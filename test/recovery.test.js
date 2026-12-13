import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist, route } from '../src/game.js'
import {
  nearestSite,
  sites,
  courtesySpot,
  available,
  collect,
  hurt,
  newVitals,
} from '../src/recovery.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile, begin } from '../src/dispatch.js'

const saved = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
const tick = (g, ...keys) => g.step(1 / 90, new Set(keys))

test('all supply markers and clinic parking spots clear walls and water', () => {
  assert.equal(new Set(sites.map((s) => s.key)).size, 92)
  for (const s of sites) {
    const q = { ...s }
    assert.ok(constrain(q, 4, 4) && dist(q, s) < 0.01, s.key)
    if (s.supply === 'clinic') {
      const car = courtesySpot(s),
        p = { ...car }
      assert.ok(constrain(p) && dist(p, car) < 0.01, s.key)
    }
  }
})
test('armor protects the driver across cars, fender benders and impact cooldowns', () => {
  const g = new Game()
  g.vitals.armor = 25
  g.strike(0, 0, 120)
  assert.equal(g.vitals.armor, 25)
  g.invincible = 0
  g.strike(0, 0, 285)
  assert.equal(g.vitals.armor, 7)
  assert.equal(g.vitals.health, 100)
  g.strike(0, 0, 500)
  assert.equal(g.vitals.armor, 7)
  g.useCar()
  g.useCar()
  assert.ok(!g.p.onFoot)
  g.invincible = 0
  g.strike(0, 0, 420, true)
  assert.equal(g.vitals.armor, 0)
  assert.equal(g.vitals.health, 89)
})
test('a late sprint into the path of a moving car causes one injury, normal yielding stays safe', () => {
  for (const [speed, side, ahead, expected] of [
    [86, 16.5, 20, 75],
    [44, 16.5, 20, 100],
    [0, 16.5, 20, 100],
    [86, 0, 36, 100],
  ]) {
    const g = new Game()
    Object.assign(g.p, { onFoot: true, speed })
    const c = { x: g.p.x - side, y: g.p.y + ahead, a: 0, speed: 100 }
    g.traffic = [c]
    g.trafficStep(1 / 90)
    assert.equal(c.speed, 0)
    assert.equal(g.vitals.health, expected)
    g.trafficStep(1 / 90)
    assert.equal(g.vitals.health, expected)
  }
})
test('tracked supplies do not complete courier checkpoints and require leaving the car', () => {
  const g = new Game()
  const s = nearestSite(g, 'armor')
  g.vitals.track = s.key
  Object.assign(g.p, { x: s.x, y: s.y })
  g.advance()
  collect(g)
  assert.equal(g.stop, 0)
  assert.equal(g.vitals.armor, 0)
  assert.equal(g.goal, s)
  g.p.onFoot = true
  collect(g)
  assert.equal(g.vitals.track, null)
  assert.equal(g.vitals.armor, 50)
  assert.ok(!available(g, s))
  g.clock += 90
  collect(g)
  assert.equal(g.vitals.armor, 100)
})
test('first aid and clinic healing cap at full health, stars are unique and capped at five lives', () => {
  const g = new Game()
  g.p.onFoot = true
  const get = (type) => {
    const s = nearestSite(g, type)
    Object.assign(g.p, { x: s.x, y: s.y })
    collect(g)
    return s
  }
  hurt(g, 60)
  get('kit')
  assert.equal(g.vitals.health, 80)
  get('clinic')
  assert.equal(g.vitals.health, 100)
  const star = get('life')
  g.clock += 500
  assert.ok(!available(g, star))
  get('life')
  const spare = get('life')
  assert.equal(g.vitals.lives, 5)
  assert.ok(available(g, spare))
  const savedGame = recover(saved(g)).game
  assert.deepEqual(savedGame.vitals, g.vitals)
  assert.ok(!available(savedGame, star))
})
test('fatal crash cancels a chase and resets the active run, preserves the wreck and offers a working car', () => {
  const g = new Game()
  g.money = 720
  g.job = 1
  g.stop = 2
  g.heat = 3
  g.vitals.health = 5
  g.strike(0, 0, 500)
  tick(g)
  assert.deepEqual([g.money, g.job, g.stop, g.heat], [720, 1, 0, 0])
  assert.equal(g.vitals.lives, 2)
  assert.equal(g.vitals.health, 100)
  assert.ok(g.p.onFoot && g.parked.some((c) => c.damage > 0))
  assert.ok(g.targetCar?.courtesy)
  g.useCar()
  assert.ok(!g.p.onFoot && g.p.courtesy)
  assert.equal(g.p.damage, 0)
})
test('the last life freezes play and a failed crew contract leaves the regular shift intact', () => {
  const g = new Game()
  g.vitals.lives = 1
  hurt(g, 100)
  tick(g)
  const over = recover(saved(g)).game
  assert.equal(over.vitals.lives, 0)
  tick(over, 'up')
  assert.equal(over.clock, g.clock)
  const shift = new Game(),
    run = new Game()
  assert.ok(begin(run, profile(), 0))
  hurt(run, 100)
  tick(run, 'up')
  assert.equal(run.contract.result.reason, 'Driver injured')
  assert.deepEqual(snapshot(run, shift, profile()).world.vitals, newVitals())
})
test('Lower Manhattan routes and supplies survive loading, older saves have sensible defaults', () => {
  const g = new Game()
  g.relocate({ x: 7216, y: 37081, a: 0 }, false)
  g.vitals.track = nearestSite(g, 'life').key
  const data = saved(g)
  const restored = recover(data).game
  assert.equal(restored.goal, g.goal)
  assert.ok(route(restored.p, restored.goal).length > 2)
  data.world.vitals.lives = -1
  assert.throws(() => recover(data))
  delete data.world.vitals
  assert.deepEqual(recover(data).game.vitals, newVitals())
})
