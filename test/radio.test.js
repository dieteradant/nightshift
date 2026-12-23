import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import {
  begin,
  beginEpisode,
  profile,
  settle,
  buy,
  endContract,
} from '../src/dispatch.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { sights } from '../src/places.js'
import { episodes } from '../src/radio.js'
import { earn, stunt } from '../src/score.js'
import { mix } from '../src/mix.js'
const copy = (g, f, s = null) =>
  recover(JSON.parse(JSON.stringify(snapshot(g, s, f))))
const gas = new Set(['up', 'boost'])

test('older careers receive starting points once and spending leaves scores alone', () => {
  const f = profile({ cash: 1250 })
  assert.equal(f.radio.score, 1250)
  assert.ok(buy(f, 'nitro'))
  assert.equal(f.cash, 50)
  assert.deepEqual(profile(f), f)
  assert.deepEqual(
    profile({ radio: { score: -1, best: [2, 2, 2], multiplier: 9 } }).radio,
    { score: 0, best: [0, 0, 0], multiplier: 5, muted: false },
  )
})
test('scores unlock episodes in order and replays pay once at the current multiplier', () => {
  const f = profile(),
    g = new Game()
  assert.ok(!beginEpisode(g, f, 0))
  assert.ok(begin(g, f, 0))
  g.contract.time = 5
  endContract(g)
  settle(f, g.contract)
  assert.ok(g.contract.result.unlocked)
  assert.equal(f.radio.score, 800)
  const run = new Game()
  assert.ok(beginEpisode(run, f, 0))
  run.contract.time = 25
  endContract(run)
  settle(f, run.contract)
  settle(f, run.contract)
  assert.equal(f.cash, 2300)
  assert.equal(f.radio.score, 3800)
  assert.equal(f.radio.multiplier, 3)
  assert.equal(f.radio.best[0], 2500)
  assert.ok(!beginEpisode(new Game(), f, 1))
  const replay = new Game()
  assert.ok(beginEpisode(replay, f, 0))
  replay.contract.time = 29
  endContract(replay)
  settle(f, replay.contract)
  assert.equal(f.cash, 3050)
  assert.equal(f.radio.score, 6050)
  assert.equal(f.radio.best[0], 2500)
  f.radio.score = 30000
  assert.ok(!beginEpisode(new Game(), f, 2))
  assert.ok(beginEpisode(new Game(), f, 1))
})
test('failed jobs and a lost life reset only the multiplier', () => {
  const f = profile({ radio: { score: 800, multiplier: 3 } }),
    g = new Game()
  beginEpisode(g, f, 0)
  g.contract.hits = 3
  g.step(1 / 90, gas)
  settle(f, g.contract)
  assert.equal(f.radio.multiplier, 1)
  assert.equal(f.radio.score, 800)
  const s = new Game()
  s.radio = f.radio
  for (let i = 0; i < 6; i++) earn(s, 100, 'Fare')
  assert.equal(f.radio.multiplier, 5)
  assert.equal(f.radio.score, 2800)
  s.vitals.health = 0
  s.step(1 / 90, gas)
  assert.equal(f.radio.multiplier, 1)
  assert.equal(f.radio.score, 2800)
})
test('West 57th scores once on landing, including after reloading mid-flight', () => {
  const f = profile(),
    g = new Game()
  g.radio = f.radio
  g.visitCity(sights.find((s) => s.name === 'West 57th St · Jump'))
  // Passing cars closely also scores. Clear the street to isolate the jump.
  g.traffic.length = 0
  for (let n = 0; n < 340 && g.p.air < 22; n++) g.step(1 / 90, gas)
  assert.ok(g.p.air >= 22)
  assert.equal(g.radio.score, 0)
  const { game: h } = copy(g, f)
  assert.deepEqual(h.trick, g.trick)
  for (const a of [g, h]) {
    let count = 0
    a.onEvent = (e) => {
      if (e === 'score') count++
    }
    for (let n = 0; n < 140; n++) a.step(1 / 90, gas)
    assert.equal(count, 1)
    assert.ok(a.radio.score >= 150)
    assert.equal(a.radio.multiplier, 1)
    assert.equal(a.money, 0)
  }
  assert.equal(g.radio.score, h.radio.score)
})
test('regaining grip awards a slide, an impact cancels it', () => {
  const g = new Game()
  Object.assign(g.p, { a: 0, vx: 84, vy: -180, speed: 200 })
  g.invincible = 0
  for (let i = 0; i < 35; i++) stunt(g, 1 / 90)
  assert.equal(g.radio.score, 0)
  g.p.vx = 0
  stunt(g, 1 / 90)
  assert.equal(g.radio.score, 80)
  g.p.vx = 80
  for (let i = 0; i < 35; i++) stunt(g, 1 / 90)
  g.invincible = 0.5
  stunt(g, 1 / 90)
  g.p.vx = 0
  g.invincible = 0
  stunt(g, 1 / 90)
  assert.equal(g.radio.score, 80)
})
test('episode checkpoints preserve the correct room, actor, track and underlying shift', () => {
  const f = profile({
    radio: { score: 9000, best: [1750], multiplier: 2, muted: true },
  })
  const g = new Game(),
    s = new Game()
  s.p.damage = 24
  beginEpisode(g, f, 1)
  g.useCar()
  for (let n = 0; n < 50; n++) g.step(1 / 90, gas)
  const { game, shift, career } = copy(g, f, s)
  assert.equal(game.contract.job, episodes[1])
  assert.equal(game.contract.step, 0)
  assert.equal(game.radio, shift.radio)
  assert.equal(game.radio, career.radio)
  assert.ok(career.radio.muted)
  assert.equal(shift.p.damage, 24)
  for (let n = 0; n < 90; n++) game.step(1 / 90, gas)
  assert.equal(game.contract.step, 1)
  const bad = snapshot(game, shift, career)
  bad.world.run.episode = 2
  assert.throws(() => recover(bad))
})
test('radio renders three distinct audible stems, syncs and mutes them together', () => {
  const buffers = [],
    gains = [],
    starts = []
  const ctx = {
    currentTime: 1,
    createBuffer(_, len) {
      const a = new Float32Array(len)
      buffers.push(a)
      return { getChannelData: () => a }
    },
    createBufferSource() {
      return { connect: (g) => g, start: (t) => starts.push(t) }
    },
    createGain() {
      const gain = {
        setTargetAtTime(v) {
          this.value = v
        },
      }
      gains.push(gain)
      return { connect() {}, gain }
    },
  }
  const play = mix(ctx)
  assert.deepEqual(starts, [1.025, 1.025, 1.025])
  for (const data of buffers) {
    let energy = 0
    for (const sample of data) energy += sample ** 2
    assert.ok(energy / data.length > 0.0001 && energy / data.length < 1)
  }
  assert.notDeepEqual(buffers[1], buffers[2])
  for (const n of [1, 2, 3, 0]) {
    play(n)
    assert.equal(gains.filter((g) => g.value > 0).length, n)
  }
})
