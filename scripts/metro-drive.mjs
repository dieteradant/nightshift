import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { stations } from '../src/places.js'
import { locals, boardLocal } from '../src/rail.js'
import { approach } from '../src/metro.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

for (const [line, l] of locals.entries())
  for (const dir of [1, -1]) {
    let g = new Game()
    const order = dir === 1 ? l.stops : [...l.stops].reverse()
    g.visitCity(stations[order[0]])
    g.useCar()
    assert.ok(boardLocal(g, line, dir, true))
    const visited = [order[0]]
    let reloads = 0
    for (let f = 0; f < 90 * 230 && g.room.local; f++) {
      const room = g.room,
        r = room.local,
        c = r.cab
      const { aligned, stop, offset } = approach(room)
      const keys = new Set()
      if (!stop) {
        if (aligned) {
          g.useCar()
          assert.equal(c.served, visited.length)
          visited.push(stations.indexOf(room.place))
        } else keys.add(c.assist || offset <= 1 ? 'down' : 'up')
      }
      g.step(1 / 90, keys)
      if (c.assist && reloads < visited.length) {
        const data = snapshot(
          g,
          null,
          profile({ cash: g.money, radio: g.radio }),
        )
        g = recover(JSON.parse(JSON.stringify(data))).game
        reloads++
      }
    }
    assert.ok(!g.room.local)
    assert.deepEqual(order, visited)
    assert.equal(reloads, order.length - 1)
    assert.equal(g.money, 230 * reloads + 300)
    g.useCar()
    assert.ok(!g.room && g.p.onFoot)
    assert.equal(g.parked.length, 1)
    console.log(
      l.name,
      dir,
      reloads,
      'precision stops and resumes',
      g.money,
      'earned',
    )
  }
