import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { stations } from '../src/places.js'
import { locals, boardLocal, inReach, mailTarget } from '../src/rail.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

for (const [line, l] of locals.entries())
  for (const dir of [1, -1]) {
    let g = new Game()
    const order = dir === 1 ? l.stops : [...l.stops].reverse()
    g.visitCity(stations[order[0]])
    g.useCar()
    assert.ok(boardLocal(g, line, dir))
    let delivered = 0,
      reloads = 0
    const visited = [order[0]]
    for (let n = 0; n < 170 * 90 && g.room.local; n++) {
      const room = g.room,
        r = room.local,
        q = mailTarget(r)
      const keys = new Set()
      if (q) {
        if (inReach(room.actor, q)) {
          const carrying = r.parcel
          g.useCar()
          assert.equal(r.parcel, carrying + 1)
          if (carrying) delivered++
          else {
            const data = snapshot(
              g,
              null,
              profile({ cash: g.money, radio: g.radio }),
            )
            g = recover(JSON.parse(JSON.stringify(data))).game
            reloads++
          }
        } else {
          keys.add('boost')
          const { x, y } = room.actor
          if (Math.abs(x - q.x) < 6) keys.add(y < q.y ? 'down' : 'up')
          else if (Math.abs(y) > 3) keys.add(y > 0 ? 'up' : 'down')
          else keys.add(x < q.x ? 'right' : 'left')
        }
      }
      g.step(1 / 90, keys)
      if (g.room.place !== stations[visited.at(-1)])
        visited.push(stations.indexOf(g.room.place))
    }
    assert.ok(!g.room.local)
    assert.deepEqual(visited, order)
    assert.equal(delivered, order.length - 1)
    assert.equal(reloads, delivered)
    assert.equal(g.money, 130 * delivered + 180 * Math.floor(delivered / 3))
    g.useCar()
    assert.ok(!g.room && g.p.onFoot)
    assert.equal(g.parked.length, 1)
    console.log(
      l.name,
      dir,
      delivered,
      'deliveries',
      reloads,
      'reloads',
      g.money,
      'earned',
    )
  }
