import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { visitClash, backCrew, corners, tickClash } from '../src/clashes.js'
import { recover, snapshot } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
const reload = (g) =>
  recover(JSON.parse(JSON.stringify(snapshot(g, null, profile(g))))).game
for (let i = 0; i < 6; i++)
  for (const side of [-1, 0, 1]) {
    let g = new Game()
    if (!visitClash(g, i, constrain)) throw Error('failed')
    const [ally, opponent] =
      side < 0 ? [] : [g.clash.actors[side].team, g.clash.actors[1 - side].team]
    let latest, health
    g.onEvent = (e, msg) => {
      if (msg) latest = msg
    }
    for (let f = 0; f < 2700 && (g.clash || g.fight); f++) {
      if (f === 290 && side >= 0) {
        if (!backCrew(g, side)) throw Error('join failed')
      }
      if (f === 177 || f === 344) {
        const cb = g.onEvent
        g = reload(g)
        g.onEvent = cb
      }
      const keys = new Set()
      if (g.fight) {
        const c = g.fight.actors[0],
          p = g.p
        if (dist(p, c) > 24) {
          if (Math.abs(c.x - p.x) > 5) keys.add(c.x > p.x ? 'right' : 'left')
          if (Math.abs(c.y - p.y) > 5) keys.add(c.y > p.y ? 'down' : 'up')
        }
        if (!c.guard || (c.wind > 0 && c.wind < 0.28)) keys.add('brake')
      }
      if (g.clash) health = g.clash.actors.map((o) => o.health)
      if (g.fight) g.step(1 / 90, keys)
      else {
        g.clock += 1 / 90
        tickClash(g, 1 / 90, keys, constrain)
      }
    }
    assert.ok(!g.fight && !g.clash)
    if (side < 0) {
      assert.ok(health.includes(0))
      assert.deepEqual(g.trust, [0, 0, 0])
      assert.deepEqual(g.grudges, [0, 0, 0])
    } else {
      assert.equal(g.trust[ally], 1)
      assert.equal(g.grudges[opponent], 1)
    }
    console.log(i, side, g.clock.toFixed(1), latest)
  }
