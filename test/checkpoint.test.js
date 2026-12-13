import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  profile,
  begin,
  contracts,
  endContract,
  settle,
} from '../src/dispatch.js'
import { board } from '../src/inside.js'
import { sights, stations, docks, interiors } from '../src/places.js'
import { service } from '../src/service.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { Saves } from '../src/saves.js'

const tick = (g, n, ...actions) => {
  const keys = new Set(actions)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
const copy = (game, shift, file = profile()) =>
  recover(JSON.parse(JSON.stringify(snapshot(game, shift, file))))
const visit = (g, name) => g.visitCity(sights.find((s) => s.name === name))
const memory = () => {
  const data = new Map()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
}
test('legacy saves migrate and a failed write preserves the last good record', () => {
  const store = memory()
  store.setItem(
    'nightshift.career.1',
    JSON.stringify({ cash: 2500, garage: ['brakes'], trust: [1, 3, 2] }),
  )
  const saves = new Saves(store)
  assert.equal(saves.read(), null)
  assert.equal(saves.career.cash, 2500)
  assert.deepEqual(saves.career.garage, ['brakes'])
  const g = new Game()
  tick(g, 135, 'up')
  assert.ok(saves.write(g))
  const first = saves.read().game
  store.setItem = () => {
    throw Error('Storage full')
  }
  tick(g, 90, 'up')
  assert.equal(saves.write(g), false)
  assert.equal(saves.available, false)
  assert.equal(saves.read().game.p.y, first.p.y)
})
test('restoring courier progress keeps the car, next stop, velocity and live police', () => {
  const g = new Game()
  tick(g, 140, 'up')
  g.p.finish = 3
  g.p.damage = 33
  g.alertPolice()
  tick(g, 15, 'up')
  const { game: h } = copy(g)
  assert.deepEqual(h.p, g.p)
  assert.equal(h.stop, 1)
  assert.equal(h.elapsed, g.elapsed)
  assert.deepEqual(h.goal, g.goal)
  assert.equal(h.heat, 1)
  assert.equal(h.police.length, 1)
  for (const run of [g, h]) tick(run, 50, 'up', 'right')
  assert.equal(h.p.x, g.p.x)
  assert.equal(h.p.y, g.p.y)
  assert.deepEqual(
    h.police.map((c) => [c.x, c.y]),
    g.police.map((c) => [c.x, c.y]),
  )
})
test('street cars resume mid-turn, with the same indicators and future exit choices', () => {
  const g = new Game()
  visit(g, 'Financial District')
  tick(g, 245)
  assert.ok(g.traffic.some((c) => c.turn?.distance > 0))
  const { game: h } = copy(g)
  assert.ok(service(h, 'route'))
  assert.equal(h.bayRoute.at(-1).name, 'Wall St')
  for (const game of [g, h]) tick(game, 360)
  const poses = (game) =>
    game.traffic.map((c) => [
      c.x,
      c.y,
      c.a,
      c.speed,
      c.indicator,
      c.turn?.next.id,
    ])
  assert.deepEqual(poses(h), poses(g))
})
test('a taken car stays out of its former lane and can be found parked after loading', () => {
  const g = new Game()
  const target = g.traffic.find((c) => c.lane && c.vertical && c.axis === 0)
  g.relocate({ x: target.x + 14, y: target.y, a: 0 }, true)
  g.useCar(true)
  assert.ok(!g.traffic.includes(target))
  g.p.finish = 2
  g.p.damage = 41
  g.useCar()
  const h = copy(g).game
  assert.equal(h.p.onFoot, true)
  assert.equal(h.traffic.length, g.traffic.length)
  assert.ok(!h.traffic.some((c) => c.spawnId === target.spawnId))
  assert.ok(
    ![...h.lanes.values()].flat().some((c) => c.spawnId === target.spawnId),
  )
  h.useCar()
  assert.equal(h.p.finish, 2)
  assert.equal(h.p.damage, 41)
})
test('subway travel resumes in transit with the correct station identity', () => {
  const g = new Game()
  g.visitCity(stations[0])
  g.useCar()
  board(g, 12)
  tick(g, 118)
  const h = copy(g).game
  assert.equal(h.room.to, stations[12])
  assert.equal(h.room.elapsed, g.room.elapsed)
  tick(h, 180)
  assert.equal(h.room.place, stations[12])
  h.useCar()
  assert.equal(h.p.x, stations[12].x)
  assert.ok(h.returnPoint)
})
test('rooms, boats, jumping and service detours retain their separate state', () => {
  const g = new Game()
  g.visitCity(interiors[0])
  g.useCar()
  tick(g, 25, 'left')
  const h = copy(g).game
  assert.equal(h.room.place, interiors[0])
  assert.deepEqual(h.room.actor, g.room.actor)
  h.useCar()
  h.visitCity(docks[0])
  h.useCar()
  tick(h, 32, 'up')
  const b = copy(h).game
  assert.equal(b.p.boat, true)
  assert.equal(b.p.throttle, h.p.throttle)
  const a = new Game()
  visit(a, 'West 57th St · Jump')
  service(a, 'route')
  for (let i = 0; i < 380 && a.p.air < 6; i++) tick(a, 1, 'up', 'boost')
  assert.ok(a.p.air > 0)
  const r = copy(a).game
  assert.ok(r.findBay)
  assert.equal(r.p.air, a.p.air)
  for (const game of [a, r]) tick(game, 120, 'up')
  assert.equal(r.p.y, a.p.y)
  assert.equal(r.p.air, a.p.air)
})
test('all crew jobs reload in progress alongside their frozen underlying shift', () => {
  const f = profile({
    cash: 2500,
    trust: [6, 6, 6],
    garage: ['turbo'],
    best: contracts.map(() => 1),
  })
  const shift = new Game()
  visit(shift, 'Lower East Side')
  tick(shift, 38)
  for (const [i, job] of contracts.entries()) {
    const g = new Game()
    assert.ok(begin(g, f, i))
    if (job.car) g.useCar()
    if (i === 4) g.useCar()
    tick(g, 36, 'up')
    const h = copy(g, shift, f)
    assert.equal(h.shift.p.x, shift.p.x)
    assert.equal(h.shift.clock, shift.clock)
    assert.equal(h.game.contract.job, job)
    assert.equal(h.game.contract.step, g.contract.step)
    assert.equal(h.game.contract.time, g.contract.time)
    if (job.race) assert.deepEqual(h.game.rival, g.rival)
    if (job.car) assert.ok(h.game.p.marked)
    assert.ok(h.game.parts.includes('turbo'))
    for (const run of [g, h.game]) tick(run, 8, 'up')
    assert.equal(h.game.p.x, g.p.x)
    assert.equal(h.game.p.y, g.p.y)
  }
})
test('a settled award restores the courier world without a payable result', () => {
  const g = new Game(),
    shift = new Game(),
    f = profile()
  shift.visitPark()
  begin(g, f, 0)
  endContract(g)
  settle(f, g.contract)
  const h = copy(g, shift, f)
  assert.equal(h.game.money, 800)
  assert.equal(h.game.contract, undefined)
  assert.equal(h.game.p.x, shift.p.x)
  assert.equal(h.shift, null)
})
test('manual slots freeze separate careers, resist bad data and stay independent from autosave', () => {
  const store = memory(),
    s = new Saves(store)
  const g = new Game()
  for (let n = 1; n <= 3; n++) {
    s.career.cash = n * 300
    g.visitCity(sights[n])
    assert.ok(s.write(g, null, n))
  }
  assert.ok(s.write(g))
  for (let n = 1; n <= 3; n++) {
    const saved = s.read(n)
    assert.equal(saved.game.p.x, sights[n].x)
    assert.equal(saved.game.money, n * 300)
  }
  assert.equal(s.career.cash, 900)
  store.setItem('nightshift.slot.1.1', '{')
  assert.equal(s.read(1).invalid, true)
  const corrupt = JSON.parse(store.getItem('nightshift.slot.1.2'))
  corrupt.world.player.style = 101
  store.setItem('nightshift.slot.1.2', JSON.stringify(corrupt))
  assert.equal(s.read(2).invalid, true)
  assert.equal(s.read(3).game.money, 900)
  assert.equal(s.read().game.money, 900)
})
test('a stale tab cannot overwrite another autosave on pagehide, but can save a manual slot', () => {
  const storage = memory(),
    a = new Saves(storage),
    b = new Saves(storage)
  a.read()
  b.read()
  const g = new Game()
  tick(g, 80, 'up')
  assert.ok(a.write(g))
  const saved = g.p.y
  tick(g, 55, 'up')
  assert.equal(b.write(g), false)
  assert.ok(b.conflict)
  assert.ok(b.write(g, null, 2))
  assert.equal(a.read().game.p.y, saved)
  assert.equal(a.read(2).game.p.y, g.p.y)
  b.claim()
  assert.ok(b.write(g))
  assert.equal(a.read().game.p.y, g.p.y)
})
