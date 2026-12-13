import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { bays } from '../src/service.js'
import { builds, models, collected, stock } from '../src/models.js'
import { profile } from '../src/dispatch.js'
import {
  claim,
  dismantle,
  quote,
  pickup,
  scout,
  findModel,
} from '../src/salvage.js'
import { snapshot, recover } from '../src/checkpoint.js'

function start(style = 3, bay = bays[0]) {
  const g = new Game()
  g.traffic = []
  g.relocate(bay, false)
  g.p.style = style
  return g
}
function reload(g) {
  const file = profile({ cash: g.money, salvage: g.salvage })
  return recover(JSON.parse(JSON.stringify(snapshot(g, null, file)))).game
}
test('all twenty bays allow a safe handoff and a roadworthy custom car', () => {
  for (const bay of bays) {
    const g = start(2, bay)
    assert.ok(dismantle(g, constrain), bay.name)
    assert.ok(g.p.onFoot)
    assert.ok(claim(g, 11), bay.name)
    assert.ok(!g.p.onFoot && g.p.style === 11)
    const q = { ...g.p }
    assert.ok(constrain(q) && dist(q, bay) < 1, bay.name)
  }
})
test('salvage pays once, applies wear to parts and counts different models across reloads', () => {
  let g = start()
  for (const style of [3, 3, 7, 5, 0, 2, 4, 1, 6]) {
    const fresh = !g.salvage[style]
    const n = collected(g.salvage),
      before = g.money
    g.relocate(bays[0], false)
    Object.assign(g.p, { style, damage: 50 })
    const deal = dismantle(g, constrain)
    assert.equal(
      deal.pay,
      Math.round(models[style].price * 0.7) + (fresh ? 200 : 0),
    )
    assert.equal(g.money, before + deal.pay)
    assert.ok(!dismantle(g, constrain))
    assert.equal(g.parked.length, 0)
    g = reload(g)
    assert.equal(g.money, before + deal.pay)
    assert.equal(collected(g.salvage), n + Number(fresh))
    for (const b of builds)
      assert.equal(!!pickup(g, b.style), collected(g.salvage) >= b.need)
  }
  assert.equal(collected(g.salvage), stock.length)
  assert.deepEqual(
    profile({ salvage: [1, -1, 2.1, '1', null, 4] }).salvage,
    [1, 0, 0, 0, 0, 4, 0, 0],
  )
})
test('the shop refuses loans, working vehicles, active chases and unsafe exits', () => {
  const g = start()
  for (const style of [8, 9, 10, 11, 12, 13]) {
    g.p.style = style
    assert.ok(!quote(g))
  }
  g.p.style = 0
  for (const tag of ['loan', 'courtesy', 'crewLoan', 'unitLoan', 'marked']) {
    g.p[tag] = tag === 'crewLoan' ? 0 : true
    assert.ok(!quote(g))
    delete g.p[tag]
  }
  for (const busy of [
    'contract',
    'rescue',
    'taxi',
    'boostRun',
    'heat',
    'getaway',
  ]) {
    g[busy] = 1
    assert.ok(!dismantle(g, constrain))
    g[busy] = null
  }
  g.p.speed = 40
  assert.ok(!dismantle(g, constrain))
  g.p.speed = 0
  assert.ok(!dismantle(g, () => false))
  assert.equal(g.money, 0)
  assert.equal(g.p.onFoot, false)
  assert.equal(collected(g.salvage), 0)
})
test('pickup respects occupied bays and retrieves a unique car with wear and paint', () => {
  let g = start()
  dismantle(g, constrain)
  const traffic = { ...bays[0], style: 1 }
  g.traffic = [traffic]
  assert.ok(!claim(g, 11))
  g.traffic = []
  assert.ok(claim(g, 11))
  Object.assign(g.p, { damage: 46, finish: 2, boost: 15 })
  g.useCar()
  g = reload(g)
  assert.equal(g.parked[0].style, 11)
  g.relocate(bays[2], true)
  assert.ok(claim(g, 11))
  assert.equal(g.parked.length, 0)
  assert.equal(g.p.damage, 46)
  assert.equal(g.p.finish, 2)
  assert.equal(g.p.boost, 15)
  assert.ok(!quote(g))
  assert.equal(reload(g).p.style, 11)
})
test('search locates the nearest non-crew model, survives reload and routes a taken car to service', () => {
  let g = start()
  g.useCar()
  assert.ok(!scout(g, 9))
  assert.ok(scout(g, 0))
  g = reload(g)
  assert.equal(g.scout, 0)
  const car = { style: 0, x: g.p.x - 22, y: g.p.y, a: 0, speed: 30 }
  g.traffic = [
    { ...car, x: car.x - 350 },
    { ...car, crew: 0, x: g.p.x + 12 },
    car,
  ]
  assert.equal(findModel(g), car)
  car.x = g.p.x - 11
  g.useCar()
  assert.equal(g.p.style, 0)
  assert.ok(g.findBay)
  assert.equal(g.scout, null)
  assert.ok(!g.traffic.includes(car))
  assert.ok(g.bayRoute.at(-1).service)
})
test('models change launch, grip, steering and braking while the engine limit still applies', () => {
  function drive(style, keys, ticks, speed = 0, damage = 0) {
    const g = start(style)
    Object.assign(g.p, { x: 3600, y: 4550, a: 0, speed, vy: -speed, damage })
    for (let i = 0; i < ticks; i++) g.move(1 / 90, new Set(keys))
    return g.p
  }
  assert.ok(drive(13, ['up'], 90).speed > drive(9, ['up'], 90).speed * 1.35)
  assert.ok(drive(11, ['right'], 18, 140).a > drive(12, ['right'], 18, 140).a)
  assert.ok(
    drive(13, ['down'], 12, 180).speed < drive(1, ['down'], 12, 180).speed,
  )
  assert.ok(drive(13, ['up', 'boost'], 130, 0, 80).speed < 181)
  const slip = (p) => Math.abs(p.vx * Math.cos(p.a) + p.vy * Math.sin(p.a))
  assert.ok(
    slip(drive(12, ['right'], 21, 160)) > slip(drive(11, ['right'], 21, 160)),
  )
})
test('take actual traffic from three avenue lanes and brake into the nearby bay', () => {
  for (const [i, id] of [
    [0, 2],
    [1, 1],
    [2, 6],
  ]) {
    const g = new Game(),
      b = bays[i]
    const c = g.traffic.find(
      (c) =>
        c.vertical &&
        Math.abs(c.x - b.x) < 52 &&
        dist(c, b) < 150 &&
        c.style === id,
    )
    assert.ok(c)
    g.relocate({ x: c.x - 20, y: c.y, a: 0 }, true)
    scout(g, id)
    assert.equal(g.targetCar, c)
    assert.equal(findModel(g), c)
    g.useCar()
    assert.ok(g.findBay && !g.traffic.includes(c) && !c.lane.includes(c))
    for (let frame = 0; frame < 400; frame++) {
      const gap = dist(g.p, b)
      if (gap <= 60 && g.p.speed <= 10) break
      g.step(
        1 / 90,
        new Set(gap > g.p.speed ** 2 / 880 + 43 ? ['up'] : ['down']),
      )
    }
    assert.equal(g.p.style, id)
    assert.equal(dismantle(g, constrain)?.pay, models[id].price + 200)
    assert.ok(g.p.onFoot && !g.findBay)
  }
})
