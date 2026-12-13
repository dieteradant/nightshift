import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { begin, beginEpisode, profile, settle, task } from '../src/dispatch.js'
import { board } from '../src/inside.js'
import { stations } from '../src/places.js'

function move(g) {
  const { p, room } = g,
    s = task(g)
  const keys = new Set()
  if (s.take) g.useCar()
  else if (p.onFoot) {
    if (room && s.train) {
      if (!room.to) board(g, stations.indexOf(s.train))
    } else if (
      (room && room.place !== s.inside) ||
      (!room && s.inside && g.place === s.inside)
    )
      g.useCar()
    else {
      const q = room ? s.spot : s
      const from = room ? room.actor : p
      const dx = q.x - from.x,
        dy = q.y - from.y
      keys.add('boost')
      // Cross north of the Beaver Street queue. The turning driver
      // yields indefinitely if we sprint directly into its front corner.
      if (s.foot && q.x === 7110 && p.x > 7380) {
        if (p.y > 37145) keys.add('up')
        if (p.y < 37170) keys.add('left')
        return keys
      }
      if (s.foot && q.x === 7110) {
        keys.add('left')
        if (p.y < 37390 - (p.x - 7110) * 0.63) keys.add('down')
        return keys
      }
      if (s.foot && q.x === 7470 && p.x < 8020 && p.y > 37245) {
        keys.add('up')
        return keys
      }
      if (s.foot && q.x === 7470) {
        keys.add('left')
        if (p.y > 37180 + (p.x - 7470) * 0.2) keys.add('up')
        return keys
      }
      if (s.foot && p.x > 8310) {
        keys.add('left')
        keys.add('down')
        return keys
      }
      if (
        Math.abs(dx) > 2 &&
        (room || !s.foot || Math.abs(dy) < 2 || Math.abs(dx / dy) > 0.6)
      )
        keys.add(dx < 0 ? 'left' : 'right')
      if (
        Math.abs(dy) > 2 &&
        (room || !s.foot || Math.abs(dx) < 2 || Math.abs(dy / dx) > 0.45)
      )
        keys.add(dy < 0 ? 'up' : 'down')
    }
  } else {
    let a = Math.atan2(s.x - p.x, p.y - s.y) - p.a
    a = Math.atan2(Math.sin(a), Math.cos(a))
    const d = dist(p, s)
    if (Math.abs(a) > 0.025) keys.add(a > 0 ? 'right' : 'left')
    if (s.dock && d < 140) g.useCar()
    else if (s.stop && d < 188) keys.add('brake')
    else if (p.boat) keys.add(Math.abs(a) < 1 ? 'up' : 'brake')
    else if (Math.abs(a) > 0.8) keys.add(p.speed > 50 ? 'brake' : 'up')
    else keys.add(d > 260 || p.speed < 125 ? 'up' : 'brake')
  }
  if (s.label === 'North on Sixth') keys.add('boost')
  return keys
}
// Start with an empty career. Three first-tier crew jobs and a replay
// supply the additional points between story episodes.
const f = profile()
function play(start, i) {
  const g = new Game()
  assert.ok(start(g, f, i))
  const c = g.contract
  if (start === begin && c.job.car) g.useCar()
  const nitro = new Set(['up', 'boost']),
    gas = new Set(['up']),
    brake = new Set(['brake'])
  for (let n = 0; !c.result && n < 9600; n++) {
    const keys =
      start === beginEpisode
        ? move(g)
        : i === 3
          ? g.p.y < -600
            ? brake
            : gas
          : nitro
    g.step(1 / 90, keys)
  }
  assert.ok(c.result?.success, c.result?.reason || task(g).label)
  settle(f, c)
  console.log(c.job.name, c.result.elapsed / 100, 's', f.radio.score, 'points')
}
play(begin, 0)
play(beginEpisode, 0)
play(begin, 6)
play(begin, 3)
play(beginEpisode, 1)
play(begin, 0)
play(beginEpisode, 2)
assert.ok(f.radio.best.every(Boolean))
assert.equal(f.radio.score, 49400)
assert.equal(f.cash, 11950)
