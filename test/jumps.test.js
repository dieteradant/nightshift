import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import {
  jumps,
  approach,
  tickJump,
  position,
  climb,
  tier,
  runUp,
} from '../src/jumps.js'
const s = jumps[0],
  dt = 1 / 90
const save = (g) =>
  JSON.parse(
    JSON.stringify(snapshot(g, null, profile({ ...g, cash: g.money }))),
  )
function drop(g, d, x = 0, a = s.a) {
  g.jump = { id: 0, phase: 'flight', start: g.clock - 0.8 }
  Object.assign(g.p, position(s, d * 9, x), { a, air: 0, landing: 0.27 })
  tickJump(g)
  g.clock += 0.26
  tickJump(g)
}
test('landing settles once, pays only medal upgrades and remembers the longest clean jump', () => {
  const g = new Game()
  g.clock = 2
  drop(g, s.marks[0])
  assert.equal(g.money, s.pay * 0.4)
  drop(g, s.marks[1])
  assert.equal(g.money, s.pay * 0.7)
  assert.equal(g.trust[s.team], 0)
  drop(g, s.gold)
  assert.equal(g.money, s.pay)
  assert.equal(g.trust[s.team], 1)
  drop(g, s.end)
  drop(g, s.gold)
  assert.equal(g.money, s.pay)
  assert.equal(g.jumps[0], s.end * 10)
  assert.equal(g.trust[s.team], 1)
  assert.equal(g.jump, null)
})
test('wrong heading, overflight, underflight, side exits and collisions forfeit the medal', () => {
  const g = new Game()
  g.clock = 2
  drop(g, s.gold, 0, s.a + 1)
  drop(g, s.end + 0.1)
  drop(g, s.marks[0] - 0.1)
  drop(g, s.gold, 27)
  g.invincible = 0.3
  drop(g, s.gold)
  g.invincible = 0
  g.lastPedestrianHit = g.clock
  drop(g, s.gold)
  assert.equal(g.money, 0)
  assert.equal(g.jumps[0], 0)
  assert.equal(g.trust[s.team], 0)
})
test('the launch panel stays flush without nitro and during jobs or towing', () => {
  const g = new Game()
  g.clock = 2
  Object.assign(g.p, position(s, -runUp + 1), {
    speed: 300,
    vx: 0,
    vy: -300,
    boosting: false,
  })
  assert.equal(climb(g, dt), false)
  g.p.boosting = true
  for (const key of [
    'contract',
    'taxi',
    'ferry',
    'rescue',
    'hitched',
    'towed',
  ]) {
    g[key] = {}
    assert.equal(climb(g, dt), false)
    g[key] = null
  }
  Object.assign(g.p, position(s, -runUp + 1, 19))
  assert.equal(climb(g, dt), false)
  Object.assign(g.p, position(s, -runUp + 1))
  assert.ok(climb(g, dt))
  assert.equal(g.jump.phase, 'climb')
})
test('old saves default to zero and corrupt records cannot count as gold', () => {
  assert.ok(profile({}).jumps.every((dm) => dm === 0))
  assert.ok(
    profile({ jumps: [-10, 19, 10000, 300.4, '540', null] }).jumps.every(
      (dm) => dm === 0,
    ),
  )
  assert.equal(tier(s, s.end * 10 + 1), 0)
})
test('reload over Sixth Avenue preserves normal flight and rejects forged touchdowns', () => {
  let g = new Game()
  g.visitCity(s.start)
  assert.equal(approach(g).id, 0)
  const keys = new Set(['up', 'boost'])
  for (let n = 0; n < 320 && g.jump?.phase !== 'flight'; n++) g.step(dt, keys)
  assert.equal(g.jump?.phase, 'flight')
  const data = save(g)
  g = recover(data).game
  data.world.jump.phase = 'rollout'
  data.world.jump.landed = g.clock
  data.world.jump.dm = s.gold * 10
  assert.throws(() => recover(data))
  for (let i = 0; i < 200 && !g.jumpResult; i++) g.step(dt, keys)
  assert.equal(g.jumpResult.rank, 3)
  assert.equal(g.money, s.pay)
  const restored = recover(save(g)).game
  assert.equal(restored.money, s.pay)
  assert.equal(restored.jump, null)
  assert.equal(restored.jumps[0], g.jumps[0])
})
test('the short Cadman Plaza landing area penalizes an early boost', () => {
  const g = new Game(),
    site = jumps.find((q) => q.precise)
  g.visitCity(site.start)
  const keys = new Set(['up', 'boost'])
  for (let i = 0; i < 400 && !g.jumpResult; i++) g.step(dt, keys)
  assert.match(g.jumpResult.caption, /Long/)
  assert.equal(g.money, 0)
})
