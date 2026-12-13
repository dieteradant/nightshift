import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { startGetaway, clearPatrols } from '../src/pursuit.js'
import { across, updateBlock, maxHeat } from '../src/roadblock.js'
import { touchesParked, sameLevel } from '../src/access.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { roads, nearest, along, span } from '../src/island.js'
import { driveSegment, lane } from '../src/avenues.js'
import { atlas } from '../src/models.js'
import { canSignal } from '../src/medic.js'
import { sprayWarning } from '../src/search.js'

const dt = 1 / 90
const save = (g) =>
  JSON.parse(JSON.stringify(snapshot(g, null, { cash: g.money })))
function chase() {
  const g = new Game()
  assert.ok(startGetaway(g, 3))
  for (let i = 0; i < 5; i++) g.step(dt, new Set())
  assert.ok(g.blockade)
  return g
}
test('only a fresh six-star sighting on a viable street can place a roadblock', () => {
  const g = new Game()
  Object.assign(g.p, { x: 3622, y: 5150, a: 0 })
  for (let i = 0; i < 5; i++) g.alertPolice()
  updateBlock(g, constrain)
  assert.equal(g.blockade, null)
  g.alertPolice()
  g.clock += 1
  updateBlock(g, constrain)
  assert.equal(g.blockade, null)
  g.alertPolice()
  assert.equal(g.heat, maxHeat)
  updateBlock(g, constrain)
  const b = g.blockade
  assert.ok(b)
  assert.ok(dist(g.p, b) > 725)
  assert.ok(g.police.every((c) => c.holding && c.style === atlas))
  assert.equal(g.police.length, 2)
  const other = new Game()
  Object.assign(other.p, { x: 3622, y: 5150, a: 0 })
  other.parked.push(across(b, b.opening))
  other.heat = 5
  other.alertPolice()
  updateBlock(other, constrain)
  assert.ok(!other.blockade || dist(other.blockade, b) > 50)
})
test('the marked opening clears both vans and passing releases the units into pursuit', () => {
  const g = chase(),
    b = g.blockade,
    vans = g.police.filter((c) => c.holding)
  assert.equal(g.police.length, 6)
  for (let s = -65; s <= 65; s += 2) {
    const q = across(b, b.opening, s),
      prev = across(b, b.opening, s - 2)
    assert.equal(touchesParked(q, vans, prev.x, prev.y, prev.a), false)
  }
  const prev = across(b, 22, -40)
  assert.ok(touchesParked(across(b, 22, -29), vans, prev.x, prev.y, prev.a))
  Object.assign(g.p, across(b, b.opening, 105))
  g.pursuit(dt)
  assert.equal(g.blockade, null)
  assert.ok(vans.every((c) => !c.holding && c.speed > 0))
  g.alertPolice()
  g.pursuit(dt)
  assert.equal(g.blockade, null)
  clearPatrols(g)
  assert.equal(g.blockReady, 0)
  assert.equal(g.police.length, 0)
})
test('an active block survives a shift reload and rejects missing or misplaced units', () => {
  const state = save(chase())
  const g = recover(state).game
  assert.deepEqual(g.blockade, state.world.blockade)
  assert.equal(g.blockReady, state.world.blockReady)
  g.clock = g.blockade.until
  updateBlock(g, constrain)
  assert.equal(g.blockade, null)
  assert.ok(g.police.every((c) => !c.holding))
  for (const corrupt of [
    (w) => w.police.shift(),
    (w) => (w.police[0].x += 20),
    (w) => (w.blockade.opening *= -1),
    (w) => (w.state[4] = 7),
    (w) => (w.blockade = null),
  ]) {
    const data = structuredClone(state)
    corrupt(data.world)
    assert.throws(() => recover(data))
  }
})
test('a van can be taken and its emergency lights persist in the next shift', () => {
  const g = chase(),
    v = g.police.find((c) => c.holding)
  Object.assign(g.p, across(v, 20), { onFoot: true })
  g.useCar(true)
  assert.equal(g.p.style, atlas)
  assert.ok(!g.police.includes(v))
  assert.ok(!g.blockade)
  assert.ok(canSignal(g.p))
  assert.match(sprayWarning(g), /civilian/)
  g.p.beacon = true
  assert.ok(recover(save(g)).game.p.beacon)
})
test('Delancey follows connected blocks and bridge units never stop traffic below', () => {
  for (const road of [roads[1140], span]) {
    const g = new Game()
    Object.assign(g.p, along(road, road === span ? 1240 : 90, 18))
    g.heat = 5
    g.alertPolice()
    updateBlock(g, constrain)
    const b = g.blockade
    assert.ok(b)
    assert.equal(nearest(b).name, road.name)
    assert.equal(g.police.length, road === span ? 2 : 1)
    if (road === span) assert.ok(!sameLevel({ ...b, deck: false }, g.police[0]))
    else {
      assert.notEqual(nearest(b), road)
      assert.equal(b.a, nearest(b).a)
    }
  }
})
test('Sixth Avenue traffic brakes progressively for a van and restarts when clear', () => {
  const g = chase()
  const c = g.traffic.find((c) => c.x === 3622 && c.y > 4400 && c.y < 4700)
  assert.ok(c)
  let braking = false
  for (let i = 0; i < 300; i++) {
    const before = c.speed
    g.trafficStep(dt)
    if (c.braking && c.speed > 30) braking = true
    assert.ok(before - c.speed < 3)
  }
  assert.ok(braking)
  assert.ok(c.speed < 1 && c.y - g.blockade.y > 38)
  clearPatrols(g)
  for (let i = 0; i < 60; i++) g.trafficStep(dt)
  assert.ok(c.speed > 30)
})
test('downtown traffic sees the end of a parked van protruding into its lane', () => {
  const r = roads[1140],
    offset = lane(r, 1)
  const car = {
    ...along(r, 50, offset),
    d: 1,
    segment: r,
    s: 50,
    speed: 91,
    pace: 100,
    choose: () => 0.5,
  }
  const van = { ...along(r, 180, offset - 30), a: r.a + Math.PI / 2, speed: 0 }
  const player = { x: 0, y: 0, a: 0 }
  for (let i = 0; i < 270; i++)
    driveSegment(car, dt, player, i * dt, [car], [van])
  assert.ok(car.speed < 1 && car.s < 143 && car.s > 122)
  for (let i = 0; i < 90; i++) driveSegment(car, dt, player, 3 + i * dt, [car])
  assert.ok(car.speed > 35 && car.s > 150)
})
