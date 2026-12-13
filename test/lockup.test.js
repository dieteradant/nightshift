import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { bays, service } from '../src/service.js'
import { begin, profile, settle, endContract } from '../src/dispatch.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { quote, dismantle, pickup, claim } from '../src/salvage.js'
import { enterCar, leaveCar } from '../src/access.js'
import {
  lockup,
  expand,
  storeCar,
  releaseCar,
  driveOut,
  door,
  enterGarage,
  visitWorks,
  insideGarage,
  selectedSpace,
  setStarter,
  startCar,
  streetCopy,
} from '../src/lockup.js'
const idle = new Set(),
  up = new Set(['up'])
function bayCar(style = 3, i = 0) {
  const g = new Game()
  g.visitCity(bays[i])
  g.step(1 / 90, idle)
  Object.assign(g.p, { style, finish: 3, damage: 16, boost: 37.5 })
  g.money = 2250
  return g
}
function stored() {
  const g = bayCar()
  assert.ok(storeCar(g, 0, constrain))
  assert.ok(g.p.onFoot && insideGarage(g))
  return g
}
function file(g) {
  return profile({ lockup: g.lockup, cash: g.money, salvage: g.salvage })
}
function clone(data) {
  return JSON.parse(JSON.stringify(data))
}
function data(g) {
  // The actual application shares its career ledger with the live shift.
  const career = file(g)
  career.lockup = g.lockup
  return clone(snapshot(g, null, career))
}
test('all twenty shops accept the car, restore the garage floor and allow a drive out in traffic', () => {
  assert.equal(bays.length, 20)
  for (const [i, b] of bays.entries()) {
    const g = bayCar(i % 8, i)
    assert.ok(storeCar(g, 0, constrain), b.name)
    assert.equal(g.parked.length, 0)
    const { game: h } = recover(data(g))
    assert.ok(insideGarage(h))
    assert.equal(h.room.place.bay, i)
    for (let n = 0; n < 150; n++) h.step(1 / 90, up)
    assert.equal(selectedSpace(h), 0)
    assert.ok(h.room.actor.y >= 24)
    h.useCar()
    assert.ok(!h.room && !h.p.onFoot && dist(h.p, b) < 63, b.name)
    assert.equal(h.p.space, 0)
    assert.equal(h.p.style, i % 8)
    assert.equal(h.p.damage, 16)
    assert.equal(h.p.finish, 3)
    assert.equal(h.p.boost, 37.5)
  }
})
test('expansion is permanent, each space holds a single car and slots cannot be overwritten', () => {
  const g = stored()
  g.money = 749
  assert.ok(!expand(g))
  g.money = 2250
  assert.ok(expand(g))
  assert.equal(g.money, 1500)
  assert.ok(expand(g))
  assert.equal(g.money, 0)
  assert.ok(!expand(g))
  for (let id = 1; id <= 2; id++) {
    g.useCar()
    assert.ok(!g.room)
    enterCar(g, { ...bays[0], style: 3, finish: id, parked: true })
    assert.ok(!storeCar(g, 0, constrain))
    assert.ok(storeCar(g, id, constrain))
  }
  assert.ok(driveOut(g, 1, constrain))
  assert.equal(g.p.finish, 1)
  assert.ok(!storeCar(g, 0, constrain))
  assert.deepEqual(
    recover(data(g)).career.lockup.cars.map((c) => c.finish),
    [3, 1, 2],
  )
})
test('a remote recall after a respray moves the same vehicle, even after a manual save', () => {
  const g = stored()
  assert.ok(driveOut(g, 0, constrain))
  assert.ok(service(g, 'paint', 5))
  g.p.damage = 78
  g.p.boost = 22
  leaveCar(g, constrain)
  assert.ok(g.p.onFoot && g.p.space == null)
  assert.equal(g.parked[0].space, 0)
  g.visitCity(bays[15])
  const h = recover(data(g)).game
  assert.ok(enterGarage(h))
  assert.ok(driveOut(h, 0, constrain))
  assert.equal(h.parked.length, 0)
  assert.equal(h.p.damage, 78)
  assert.equal(h.p.finish, 5)
  assert.equal(h.p.boost, 22)
  assert.equal(streetCopy(h, 0), h.p)
  assert.ok(!driveOut(h, 0, constrain))
  assert.ok(storeCar(h, 0, constrain))
  assert.equal(streetCopy(h, 0), undefined)
})
test('starter selection preserves wear across a new shift and disabled engines stay behind', () => {
  const g = stored()
  assert.ok(setStarter(g, 0))
  assert.ok(driveOut(g, 0, constrain))
  g.p.damage = 45
  const fresh = new Game()
  fresh.lockup = profile(data(g)).lockup
  startCar(fresh)
  assert.equal(fresh.p.damage, 45)
  assert.equal(fresh.p.style, 3)
  assert.equal(fresh.p.space, 0)
  g.p.damage = 100
  const other = new Game()
  other.lockup = profile(data(g)).lockup
  startCar(other)
  assert.equal(other.p.style, 9)
  assert.equal(other.p.space, undefined)
  assert.ok(visitWorks(other, constrain))
  other.useCar()
  assert.ok(driveOut(other, 0, constrain))
  assert.equal(other.p.damage, 100)
  assert.ok(service(other, 'patch'))
})
test('blocked exits, active fires, job vehicles and police prevent unsafe handoffs', () => {
  const g = bayCar()
  for (const prop of ['loan', 'crewLoan', 'unitLoan', 'courtesy', 'marked']) {
    g.p[prop] = prop === 'crewLoan' ? 0 : true
    assert.ok(!storeCar(g, 0, constrain))
    delete g.p[prop]
  }
  for (const style of [8, 10, 14]) {
    g.p.style = style
    assert.ok(!storeCar(g, 0, constrain))
  }
  g.p.style = 0
  for (const prop of [
    'heat',
    'taxi',
    'boostRun',
    'fight',
    'contract',
    'rescue',
    'getaway',
  ]) {
    g[prop] = 1
    assert.ok(!door(g))
    assert.ok(!visitWorks(g, constrain))
    g[prop] = null
  }
  assert.ok(!storeCar(g, 0, () => false))
  assert.ok(!g.p.onFoot && !g.lockup.cars[0])
  assert.ok(storeCar(g, 0, constrain))
  const b = bays[0]
  g.parked = [-54, 0, 54].map((d) => ({
    x: b.x,
    y: b.y + d,
    a: b.a,
    style: 1,
    parked: true,
  }))
  assert.ok(!driveOut(g, 0, constrain))
  assert.ok(insideGarage(g) && g.p.onFoot && g.lockup.cars[0])
  g.parked.length = 0
  assert.ok(driveOut(g, 0, constrain))
  leaveCar(g, constrain)
  g.parked[0].blaze = { started: 1 }
  assert.ok(!driveOut(g, 0, constrain))
  assert.equal(g.parked.length, 1)
})
test('a garage car must be released before salvage and the starter clears with it', () => {
  const g = stored()
  assert.ok(setStarter(g, 0))
  assert.ok(driveOut(g, 0, constrain))
  assert.ok(!quote(g) && !dismantle(g, constrain))
  assert.ok(releaseCar(g, 0))
  assert.equal(g.lockup.starter, null)
  assert.ok(dismantle(g, constrain))
  assert.ok(!driveOut(g, 0, constrain))
  assert.equal(g.salvage[3], 1)
})
test('custom builds do not duplicate through the salvage counter or a car change', () => {
  const g = bayCar(11)
  g.salvage[1] = 1
  assert.ok(storeCar(g, 0, constrain))
  g.useCar()
  assert.ok(!pickup(g, 11))
  assert.ok(driveOut(g, 0, constrain))
  g.useCar()
  assert.ok(!claim(g, 11))
  g.useCar()
  assert.equal(g.p.space, 0)
  assert.ok(releaseCar(g, 0))
  g.useCar()
  assert.ok(claim(g, 11))
  assert.equal(g.parked.length, 0)
})
test('a contract and a clinic visit retain the courier shift’s private car', () => {
  const g = stored()
  assert.ok(driveOut(g, 0, constrain))
  const f = file(g)
  g.lockup = f.lockup
  const run = new Game()
  assert.ok(begin(run, f, 0))
  const resumed = recover(clone(snapshot(run, g, f)))
  assert.equal(resumed.game.p.space, undefined)
  assert.equal(resumed.shift.p.space, 0)
  endContract(resumed.game)
  settle(resumed.career, resumed.game.contract)
  const { game: h } = recover(
    clone(snapshot(resumed.game, resumed.shift, resumed.career)),
  )
  h.vitals.health = 0
  h.step(1 / 90, idle)
  assert.ok(h.p.onFoot && h.p.space == null)
  assert.equal(h.parked.filter((c) => c.space === 0).length, 1)
  assert.equal(recover(data(h)).game.lockup.cars[0].style, 3)
})
test('old saves have a free space and invalid or duplicate garage references cannot load', () => {
  assert.deepEqual(profile().lockup, {
    capacity: 1,
    starter: null,
    cars: [null, null, null],
  })
  assert.deepEqual(
    lockup({
      starter: 0,
      cars: [{ style: 100, finish: 1, fuel: 90, damage: 0 }],
    }),
    lockup(),
  )
  const g = stored()
  const wrong = data(g)
  wrong.world.room.bay = 254
  assert.throws(() => recover(wrong))
  driveOut(g, 0, constrain)
  const duplicate = data(g)
  duplicate.world.parked.push({ ...duplicate.world.player, parked: true })
  assert.throws(() => recover(duplicate))
})
test('a fresh shift can take a passing cab, store it free and start the next shift in it', () => {
  const g = new Game()
  g.useCar()
  const run = new Set(['left', 'boost'])
  for (let n = 0; n < 30; n++) g.step(1 / 90, run)
  for (let n = 0; n < 160 && !g.targetCar; n++) g.step(1 / 90, idle)
  const cab = g.targetCar
  assert.ok(cab && !cab.parked)
  g.useCar()
  assert.ok(!g.p.onFoot && !g.traffic.includes(cab))
  assert.ok(visitWorks(g, constrain))
  assert.ok(storeCar(g, 0, constrain))
  assert.equal(g.money, 0)
  assert.ok(setStarter(g, 0))
  const h = new Game()
  h.lockup = profile(data(g)).lockup
  startCar(h)
  assert.equal(h.p.style, cab.style)
  assert.equal(h.p.space, 0)
  assert.ok(!h.p.loan)
})
