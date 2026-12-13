import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile, beginCut, settle } from '../src/dispatch.js'
import {
  archive,
  collectReel,
  cuts,
  ghostAt,
  reels,
  unlocked,
  visibleReel,
} from '../src/reels.js'
import { openRoom } from '../src/inside.js'
const dt = 1 / 90,
  empty = new Set()
const full = () => profile({ album: { found: reels.map((q) => q.key) } })
function footRun(f, delay = 0) {
  const g = new Game()
  assert.ok(beginCut(g, f, 1))
  const south = new Set(['boost', 'down']),
    north = new Set(['boost', 'up'])
  for (let n = 0; n < 2300 && !g.contract.result; n++)
    g.step(
      dt,
      n < delay ? new Set(['brake']) : g.contract.step < 2 ? south : north,
    )
  return g.contract
}
test('legacy saves start empty, deduplicate finds and unlock only full sets', () => {
  assert.equal(new Set(reels.map((q) => q.key)).size, 24)
  const data = snapshot(new Game(), null, profile())
  delete data.album
  const { game, career } = recover(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(game.album, archive())
  assert.equal(game.album, career.album)
  const keys = cuts[0].reels.map((q) => q.key)
  for (const key of keys) {
    assert.ok(!beginCut(game, career, 0))
    game.album.found.push(key)
  }
  assert.equal(archive({ found: [...keys, keys[0], 'bad'] }).found.length, 6)
  assert.ok(!unlocked(game.album, 1))
  assert.ok(beginCut(game, career, 0))
  assert.equal(game.contract.ghost, null)
})
test('room reels require the correct interior and a stationary train, and pay once even after restore', () => {
  const g = new Game(),
    file = profile(),
    q = reels[2]
  g.album = file.album
  g.radio = file.radio
  g.visitCity(q.start)
  g.room = openRoom(reels[0].place)
  assert.ok(!visibleReel(g, q))
  g.room = openRoom(q.place)
  Object.assign(g.room.actor, { x: q.x, y: q.y })
  g.room.to = reels[0].place
  collectReel(g)
  assert.equal(g.money, 0)
  delete g.room.to
  collectReel(g)
  assert.equal(g.money, 150)
  assert.equal(file.radio.score, 150)
  file.cash = g.money
  const { game } = recover(JSON.parse(JSON.stringify(snapshot(g, null, file))))
  collectReel(game)
  assert.equal(game.money, 150)
  assert.deepEqual(game.album.found, [q.key])
})
test('street reels require walking and cannot be claimed from a bridge, by boat, or during a trial', () => {
  const g = new Game(),
    q = reels[1]
  Object.assign(g.p, { x: q.x, y: q.y })
  collectReel(g)
  g.p.onFoot = true
  g.p.deck = true
  collectReel(g)
  g.p.deck = false
  g.p.boat = true
  collectReel(g)
  g.p.boat = false
  g.contract = {}
  collectReel(g)
  assert.equal(g.money, 0)
  g.contract = null
  collectReel(g)
  assert.equal(g.money, 150)
})
test('waterfront needs a boat, last reel pays a bonus and the trial unlock survives a new shift', () => {
  const g = new Game(),
    q = reels.at(-1),
    file = profile()
  g.album = file.album
  file.album.found = cuts[3].reels.slice(0, -1).map((r) => r.key)
  Object.assign(g.p, { x: q.x, y: q.y, onFoot: true })
  collectReel(g)
  assert.equal(g.money, 0)
  g.p.onFoot = false
  g.p.boat = true
  collectReel(g)
  assert.equal(g.money, 750)
  assert.ok(beginCut(new Game(), profile(file), 3))
})
test('ghost interpolates position, jump, final partial sample and heading across the angle seam', () => {
  const run = {
    time: 0.05,
    ghost: {
      elapsed: 14,
      frames: [0, 0, 3130, 0, 10, 10, -3130, 10, 12, 14, -3100, 6],
    },
  }
  const p = ghostAt(run)
  assert.equal(p.x, 5)
  assert.equal(p.air, 5)
  assert.ok(Math.abs(Math.PI - p.a) < 0.001)
  run.time = 0.12
  assert.ok(Math.abs(ghostAt(run).y - 12) < 0.001)
  run.time = 0.15
  assert.equal(ghostAt(run), undefined)
})
test('best trace wins, payouts settle once and slower replays keep the original ghost', () => {
  const file = full()
  const r = footRun(file, 35)
  assert.ok(r.result.success)
  settle(file, r)
  settle(file, r)
  assert.equal(file.cash, r.job.pay)
  assert.ok(r.result.record)
  const previous = file.album.best[1]
  assert.ok(profile(file).album.best[1])
  const slower = footRun(file, 54)
  assert.equal(slower.ghost, previous)
  settle(file, slower)
  assert.ok(!slower.result.record)
  assert.equal(file.album.best[1], previous)
  assert.equal(file.cash, r.job.pay * 1.5)
  const faster = footRun(file)
  settle(file, faster)
  assert.ok(faster.result.record)
  assert.ok(file.album.best[1].elapsed < previous.elapsed)
  assert.deepEqual(file.album.best[1].splits, faster.trace.splits)
})
test('mid-trial save restores the current recording, prior ghost and shift. Reject malformed traces and locked runs', () => {
  const file = full()
  settle(file, footRun(file))
  const g = new Game()
  beginCut(g, file, 1)
  g.useCar()
  assert.ok(g.p.onFoot)
  const keys = new Set(['down', 'boost'])
  for (let n = 0; n < 405; n++) g.step(dt, keys)
  const data = JSON.parse(JSON.stringify(snapshot(g, new Game(), file)))
  const saved = recover(data)
  assert.equal(saved.game.contract.step, 1)
  assert.deepEqual(saved.game.contract.trace, g.contract.trace)
  assert.deepEqual(ghostAt(saved.game.contract), ghostAt(g.contract))
  assert.equal(saved.shift.album, saved.career.album)
  saved.game.step(dt, keys)
  assert.equal(saved.game.contract.time, g.contract.time + dt)
  for (const change of [
    (s) => (s.album.found = []),
    (s) => s.world.run.trace.frames.pop(),
    (s) => (s.world.run.trace.frames[0] = 10000),
    (s) => (s.world.run.trace.splits[0] = -1),
    (s) => (s.world.run.phone = 0),
  ]) {
    const copy = structuredClone(data)
    change(copy)
    assert.throws(() => recover(copy))
  }
  data.album.best[1].frames[2] = Infinity
  assert.equal(recover(data).game.contract.ghost, null)
})
test('an unfinished time trial does not produce a ghost or payout', () => {
  const file = full(),
    g = new Game()
  beginCut(g, file, 0)
  g.contract.time = cuts[0].seconds - dt / 2
  g.step(dt, new Set(['up']))
  settle(file, g.contract)
  assert.equal(g.contract.result.success, false)
  assert.equal(file.cash, 0)
  assert.equal(file.album.best[0], null)
})
