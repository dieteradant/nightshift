import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, constrain } from '../src/game.js'
import {
  endScene,
  keepBag,
  scenes,
  tickScene,
  visitPocket,
} from '../src/encounters.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { along, roads } from '../src/island.js'
import { walkers } from '../src/walkers.js'
import { canReport, reportTheft, assistTick } from '../src/street-response.js'
import { lane } from '../src/avenues.js'
import { random } from '../src/random.js'
import { recruit } from '../src/partner.js'
const idle = new Set(),
  dt = 1 / 90
const save = (g) =>
  JSON.parse(
    JSON.stringify(
      snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
    ),
  )
const reload = (g) => recover(save(g)).game
function run(g, keys, frames, until = () => false) {
  const input = new Set(keys)
  for (let i = 0; i < frames && !until(); i++) g.step(dt, input)
}
function visit(i = 0, cash = 1000) {
  const g = new Game()
  g.money = cash
  assert.ok(visitPocket(g, i))
  assert.ok(g.p.onFoot && g.encounters.active.pocket)
  return g
}
test('all six sidewalks allow an on-foot guard before a debit, including practice with no money', () => {
  for (const [i, s] of scenes.entries()) {
    const g = visit(i, i ? 1000 : 0)
    assert.equal(dist(g.p, s.start), 0)
    const r = g.encounters.active
    run(g, [], 4)
    assert.ok(!r.started && !r.elapsed)
    run(g, ['brake'], 165, () => !g.encounters.active)
    assert.equal(g.money, i ? 1000 : 0)
    assert.ok(!g.encounters.active && g.encounters.pocketReady > 180)
    assert.equal(g.encounters.drivers.length, 1)
    assert.equal(g.heat, 0)
  }
})
test('Eighth Avenue wallet is debited once, carried through two reloads and returned with no score or multiplier bonus', () => {
  let g = visit(0, 2000)
  run(g, ['boost'], 65)
  g = reload(g)
  run(g, [], 210)
  const r = g.encounters.active
  assert.ok(r.stage === 'run' && r.amount === 125)
  assert.equal(g.money, 1875)
  assert.equal(keepBag(g), false)
  g = reload(g)
  run(g, ['up', 'brake'], 360, () => !g.encounters.active)
  assert.ok(!g.encounters.active)
  g = reload(g)
  run(g, ['brake'], 3)
  assert.equal(g.money, 2000)
  assert.equal(g.encounters.refunded, 125)
  assert.equal(g.radio.score, 0)
  assert.equal(g.radio.multiplier, 1)
  assert.equal(g.encounters.kept + g.encounters.returned, 0)
  assert.ok(g.encounters.pocketReady > g.clock + 179)
})
test('running away, a nearby recruited partner and abandoning a chase settle at the right moment', () => {
  const away = visit()
  run(away, ['down', 'boost'], 390, () => !away.encounters.active)
  assert.ok(!away.encounters.active)
  assert.equal(away.money, 1000)
  const scene = new Game()
  scene.money = 1000
  scene.visitCity({ x: 2503, y: 4096, a: 0, kind: 'street' })
  scene.trust.fill(4)
  assert.ok(recruit(scene, constrain))
  scene.encounters.walks = 23
  run(scene, ['up'], 2, () => scene.encounters.active)
  assert.ok(scene.encounters.active?.pocket)
  run(scene, [], 360, () => !scene.encounters.active)
  assert.ok(!scene.encounters.active && scene.partner)
  assert.equal(scene.money, 1000)
  const lost = visit(0, 750)
  run(lost, ['boost'], 210)
  lost.visitPark()
  assert.ok(!lost.encounters.active)
  assert.equal(reload(lost).money, 675)
})
test('a Times Square pedestrian leaves their walking loop after sustained walking, but not during other activities', () => {
  const g = new Game()
  g.money = 640
  g.visitCity({ x: 2503, y: 4096, a: 0, kind: 'street' })
  run(g, ['up'], 736)
  assert.ok(!g.encounters.active)
  const file = save(g)
  run(g, ['up'], 3, () => g.encounters.active)
  const r = g.encounters.active
  assert.ok(r?.pocket && r.started)
  let found = 0
  walkers({ ...g.p, w: 350, h: 350 }, g.clock, (x, y, a, s, id, scale, key) => {
    if (key === r.pedestrian) {
      found++
      assert.ok(dist({ x, y }, r.runner) < 0.001)
    }
  })
  assert.equal(found, 1)
  assert.equal(reload(g).encounters.active.pedestrian, r.pedestrian)
  for (const state of [
    { match: {} },
    { contract: {} },
    { stop: 1 },
    { heat: 1 },
    { money: 49 },
    { findBay: true },
    { waitingBus: {} },
    { clash: {} },
    { dispute: {} },
    { rescue: {} },
    { taxi: {} },
    { shuttle: {} },
  ]) {
    const h = Object.assign(recover(file).game, state)
    h.clock += 0.4
    tickScene(h, dt, idle, constrain)
    assert.ok(!h.encounters.active)
  }
})
test('Chambers Street walker uses the actual angled sidewalk and a cooldown survives saving', () => {
  const g = new Game()
  g.money = 560
  g.clock = 12
  const road = roads[47]
  g.visitCity({ ...along(road, road.len / 2, road.w + 14), kind: 'street' })
  g.p.speed = 44
  g.encounters.walks = 23
  tickScene(g, dt, idle, constrain)
  const r = g.encounters.active
  assert.ok(r.pocket && r.pedestrian < 0)
  assert.ok(Math.abs(Math.sin(r.start.a - road.a)) < 1e-6)
  endScene(g)
  const h = reload(g)
  h.encounters.ready = 0
  h.encounters.walks = 23
  h.clock += 0.5
  tickScene(h, dt, idle, constrain)
  assert.ok(!h.encounters.active)
})
test('Orchard Street thief enters a live Vela, a queued report finds a real patrol and F retrieves the cash and car', () => {
  let g = visit(3, 830)
  run(g, ['boost'], 1200, () => g.encounters.active?.stage === 'drive')
  let r = g.encounters.active
  assert.ok(r?.stage === 'drive' && g.traffic.includes(r.car))
  assert.equal(g.money, 747)
  assert.ok(canReport(g) && reportTheft(g))
  assert.ok(r.reportUntil && !canReport(g))
  g = reload(g)
  r = g.encounters.active
  run(g, [], 148, () => r.response)
  assert.ok(r.response?.unit.beacon && !r.reportUntil)
  g = reload(g)
  r = g.encounters.active
  const car = r.car,
    unit = r.response.unit
  Object.assign(g.p, {
    x: car.x + 18 * Math.cos(car.a),
    y: car.y + 18 * Math.sin(car.a),
  })
  g.useCar()
  assert.ok(!g.p.onFoot && !g.encounters.active && !unit.beacon)
  assert.equal(g.money, 830)
  assert.equal(g.heat, 0)
  assert.equal(g.p.style, car.style)
  assert.ok(!g.traffic.includes(car))
  assert.equal(reload(g).money, 830)
})
test('a patrol that has stopped the thief returns the wallet instead of adding a reporting reward', () => {
  const g = visit(0, 460)
  run(g, ['boost'], 171)
  const r = g.encounters.active
  const segment = roads[47]
  const c = (s, style) => ({
    ...along(segment, s, lane(segment, 1)),
    a: segment.a,
    style,
    segment,
    d: 1,
    s,
    speed: 0,
    pace: 74,
    choose: random(s),
  })
  const car = c(300, 3),
    unit = c(239, 8)
  g.traffic.push(car, unit)
  r.stage = 'drive'
  r.car = car
  assert.ok(reportTheft(g))
  for (let i = 0; i < 1190 && g.encounters.active; i++) {
    g.clock += dt
    r.elapsed += dt
    assistTick(g, r, dt, endScene)
  }
  assert.ok(!unit.beacon && !g.encounters.active)
  assert.equal(g.encounters.refunded, 46)
  assert.equal(g.money, 460)
  assert.equal(g.radio.score, 0)
})
test('corrupt wallet balances, escape routes and dispatch timers are rejected', () => {
  const g = visit()
  run(g, ['boost'], 170)
  for (const patch of [
    { amount: 200 },
    { amount: -1 },
    { taken: 300 },
    { stage: 'return' },
    { stage: 'drive' },
    { pedestrian: {} },
    { start: null },
    { reportUntil: 100 },
    { theft: true },
  ]) {
    const data = save(g)
    Object.assign(data.world.encounters.active, patch)
    assert.throws(() => recover(data))
  }
})
