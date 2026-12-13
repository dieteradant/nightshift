import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { beginPhone, profile, settle, task } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { chooseDeal, choosing, phones, localPhone } from '../src/phones.js'
import { board } from '../src/inside.js'
import { stations } from '../src/places.js'

function move(g) {
  const s = task(g),
    { p, room } = g
  const keys = new Set()
  if (
    s.take ||
    (s.boat && p.onFoot) ||
    (room && !s.train && room.place !== s.inside) ||
    (!room && s.inside && s.inside === g.place)
  )
    g.useCar()
  else if (s.train) {
    if (!room.to) board(g, stations.indexOf(s.train))
  } else if (p.onFoot) {
    const q = room ? s.spot : s,
      from = room ? room.actor : p
    const dx = q.x - from.x,
      dy = q.y - from.y
    if (s.inside === stations[12].entry && !room && p.y < 37240) {
      keys.add('down')
      keys.add('boost')
      return keys
    }
    if (dist(from, q) > (s.foot ? 18 : 4)) {
      keys.add('boost')
      if (Math.abs(dx) > 2) keys.add(dx > 0 ? 'right' : 'left')
      if (Math.abs(dy) > 2) keys.add(dy > 0 ? 'down' : 'up')
    }
  } else {
    const d = dist(s, p)
    let a = Math.atan2(s.x - p.x, p.y - s.y) - p.a
    a = Math.atan2(Math.sin(a), Math.cos(a))
    if (p.boat) {
      if (Math.abs(a) > 0.025) keys.add(a > 0 ? 'right' : 'left')
      if (s.dock && d < 140) g.useCar()
      else keys.add(Math.abs(a) < 1 ? 'up' : 'brake')
    } else {
      if (
        g.contract.job.deal === 0 &&
        g.contract.step >= 3 &&
        p.y < -1360 &&
        p.a > -1.55
      )
        keys.add('left')
      if (s.stop && d < 68 + (p.speed * p.speed) / 680) keys.add('brake')
      else if (
        g.contract.job.deal === 0 &&
        ((g.contract.step === 2 && d < 440) || g.contract.step === 3) &&
        p.speed > 109
      )
        keys.add('brake')
      else keys.add('up')
    }
  }
  return keys
}
let file = profile({ phones: Array(6).fill(1000) })
for (const base of phones.filter((j) => j.offers))
  for (const side of [0, 1]) {
    let g = new Game(),
      shift = new Game()
    shift.visitCity(base.start)
    assert.equal(localPhone(shift), base)
    assert.ok(beginPhone(g, file, base.phone))
    function reload() {
      const state = recover(
        JSON.parse(JSON.stringify(snapshot(g, shift, file))),
      )
      g = state.game
      shift = state.shift
      file = state.career
      assert.equal(localPhone(shift), base)
    }
    let picked = false,
      saved = false
    for (let n = 0; n < base.seconds * 91 && !g.contract.result; n++) {
      if (choosing(g.contract)) {
        reload()
        const t = g.contract.time
        g.step(1, new Set(['up']))
        assert.equal(g.contract.time, t)
        assert.ok(chooseDeal(g, side))
        assert.ok(!chooseDeal(g, 1 - side))
        picked = true
      }
      g.step(1 / 90, move(g))
      if (picked && !saved && (g.room?.to || g.p.boat || g.p.speed > 80)) {
        reload()
        saved = true
      }
    }
    const run = g.contract
    if (!run.result?.success || !saved) {
      console.error(
        base.name,
        side,
        run.step,
        task(g).label,
        run.result?.reason,
        g.p.x,
        g.p.y,
        g.p.a,
        g.p.speed,
        g.room?.actor,
      )
      process.exitCode = 1
      continue
    }
    settle(file, run)
    assert.equal(run.result.reward, base.offers[side].pay)
    assert.equal(file.endings[base.team * 2 + side], run.result.elapsed)
    console.log(
      base.name,
      base.offers[side].title,
      run.result.elapsed / 100,
      's',
    )
  }
assert.ok(file.endings.every(Boolean))
