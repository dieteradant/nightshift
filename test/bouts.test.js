import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, constrain } from '../src/game.js'
import { beginBout, bouts, ringSize } from '../src/bouts.js'
import { settle, contracts, profile, endContract } from '../src/dispatch.js'
import { offend, goodwill } from '../src/reputation.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { localDistrict } from '../src/turf.js'
const idle = new Set(),
  punch = new Set(['brake']),
  dt = 1 / 90
const raw = (g, shift, f) => JSON.parse(JSON.stringify(snapshot(g, shift, f)))
function open(id = 2) {
  const g = new Game(),
    shift = new Game(),
    f = profile()
  shift.playing = true
  assert.ok(beginBout(g, f, id))
  return { g, shift, f }
}
function ambient(level = 2) {
  const g = new Game()
  g.relocate({ ...bouts[2], a: 0 }, true)
  g.grudges[1] = level
  g.step(dt, new Set(['up']))
  return g
}
test('six rings sit in open streets in their districts with room for movement', () => {
  for (const [id, q] of bouts.entries()) {
    assert.equal(localDistrict(q), id)
    for (let i = 0; i < 36; i++) {
      const p = {
        x: q.x + ringSize * Math.cos((i * Math.PI) / 18),
        y: q.y + ringSize * Math.sin((i * Math.PI) / 18),
      }
      const c = { ...p }
      assert.ok(constrain(c, 5, 5) && dist(c, p) < 0.01 && !c.deck)
    }
    const { g } = open(id)
    g.step(dt, idle)
    assert.equal(g.contract.started, false)
    g.useCar()
    assert.ok(g.p.onFoot)
    const right = new Set(['right'])
    for (let i = 0; i < 145; i++) g.step(dt, right)
    assert.ok(dist(g.p, q) <= ringSize + 0.001)
    assert.ok(g.traffic.every((c) => dist(c, q) > 145))
  }
})
test('grudges grow after lost trust, cap at hunting and forgive a successful job', () => {
  const f = profile({ trust: [0, 1, 0] })
  function win(i) {
    const run = {
      i,
      job: contracts[i],
      result: { success: true, elapsed: 350 },
    }
    settle(f, run)
    settle(f, run)
  }
  win(0)
  assert.equal(f.trust[1], 0)
  assert.equal(f.grudges[1], 0)
  win(0)
  assert.equal(f.grudges[1], 1)
  win(0)
  assert.equal(f.grudges[1], 2)
  win(0)
  win(0)
  assert.equal(f.grudges[1], 3)
  win(3)
  assert.equal(f.grudges[1], 0)
  assert.equal(f.trust[1], 2)
  assert.deepEqual(profile(f), f)
  assert.deepEqual(profile({ grudges: [-1, '2', 99] }).grudges, [0, 0, 3])
})
test('a saved bout restores the gloves, timing and original shift. Its reward and truce apply once', () => {
  const { g, shift, f } = open()
  shift.p.damage = 57
  shift.vitals.health = 42
  shift.stop = 1
  shift.elapsed = 53
  shift.grudges = f.grudges
  offend(f, 1)
  offend(f, 1)
  for (let i = 0; i < 147; i++) g.step(dt, punch)
  assert.ok(g.fight.energy < 100)
  const saved = recover(raw(g, shift, f))
  assert.deepEqual(saved.game.fight, g.fight)
  for (let i = 0; i < 900 && !g.contract.result; i++) {
    g.step(dt, punch)
    saved.game.step(dt, punch)
  }
  assert.deepEqual(g.contract.result, saved.game.contract.result)
  assert.ok(g.contract.result.success)
  settle(f, g.contract)
  settle(f, g.contract)
  assert.equal(f.grudges[1], 0)
  assert.equal(f.trust[1], 1)
  assert.equal(f.cash, 600)
  assert.ok(f.bouts[2] > 0)
  const restored = recover(raw(g, shift, f)).game
  assert.equal(restored.money, 600)
  assert.equal(restored.vitals.health, 42)
  assert.equal(restored.p.damage, 57)
  assert.equal(restored.elapsed, 53)
  assert.equal(restored.stop, 1)
  assert.equal(restored.fight, null)
  assert.equal(restored.contract, undefined)
  const replay = new Game()
  beginBout(replay, f, 2)
  replay.contract.time = 10
  endContract(replay)
  settle(f, replay.contract)
  assert.equal(f.cash, 900)
  assert.equal(f.trust[1], 1)
})
test('holding punch against a guarded captain can lose a bout without a payout', () => {
  const { g, f, shift } = open(1)
  for (let n = 0; n < 1500 && !g.contract.result; n++) g.step(dt, punch)
  assert.equal(g.contract.result.reason, 'Knocked down')
  settle(f, g.contract)
  assert.equal(f.cash, 0)
  assert.ok(!f.bouts[1])
  assert.equal(recover(raw(g, shift, f)).game.vitals.health, 100)
})
test('a dodge avoids an incoming blow, consumes stamina, and holding the key cannot chain it', () => {
  const { g } = open()
  const o = g.fight.actors[0]
  Object.assign(o, { x: g.p.x, y: g.p.y - 20, a: Math.PI, wind: 0.06 })
  const hold = new Set(['boost'])
  for (let n = 0; n < 10; n++) g.step(dt, hold)
  assert.equal(g.vitals.health, 100)
  assert.ok(g.fight.dash > 0 && g.fight.energy === 82)
  for (let n = 0; n < 82; n++) g.step(dt, hold)
  assert.equal(g.fight.dash, 0)
  assert.equal(g.fight.evade, 0)
})
test('hostile crews engage on foot only. Driving away, outrunning or beating them ends the encounter', () => {
  const neutral = ambient(1)
  assert.equal(neutral.fight, null)
  const hot = ambient(3)
  assert.equal(hot.fight.actors.length, 2)
  const f = profile(hot)
  const g = recover(raw(hot, null, f)).game
  assert.equal(g.fight.actors.length, 2)
  g.parked.push({
    x: g.p.x + 21,
    y: g.p.y,
    a: 0,
    style: 5,
    speed: 0,
    parked: true,
  })
  g.useCar(true)
  assert.equal(g.p.style, 5)
  assert.ok(!g.fight && !g.p.onFoot)
  g.step(dt, idle)
  assert.ok(!g.fight)
  const walk = ambient()
  assert.equal(walk.fight.actors.length, 1)
  assert.equal(walk.goal, null)
  const sprint = new Set(['boost', 'down'])
  for (let n = 0; n < 640 && walk.fight; n++) walk.step(dt, sprint)
  assert.equal(walk.vitals.health, 100)
  assert.ok(walk.goal)
  assert.ok(!walk.fight && walk.fightReady > walk.clock)
  const street = ambient()
  for (let n = 0; n < 600 && street.fight; n++) street.step(dt, punch)
  assert.equal(street.fight, null)
  assert.equal(street.money, 0)
  assert.equal(street.grudges[1], 1)
})
test('an active rivalry in a suspended shift clears when the district changes hands or a truce is earned', () => {
  for (const takeover of [false, true]) {
    const g = ambient()
    const f = profile(g)
    if (takeover) f.turf.owners[2] = 0
    else goodwill(f, 1, 1)
    const saved = recover(raw(g, null, f))
    assert.equal(saved.game.fight, null)
  }
})
test('invalid venues, missing opponents and corrupt stamina cannot be loaded', () => {
  const { g, shift, f } = open()
  for (const edit of [
    (data) => (data.world.run.bout = 200),
    (data) => (data.world.fight.energy = -1),
    (data) => data.world.fight.actors.pop(),
    (data) => (data.world.fight.actors[0].health = 999),
    (data) => (data.world.fight.actors[0].type = 2),
  ]) {
    const data = raw(g, shift, f)
    edit(data)
    assert.throws(() => recover(data))
  }
})
