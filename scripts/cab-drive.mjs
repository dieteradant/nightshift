import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import {
  visitPickup,
  localPickup,
  hail,
  pickupAreas,
} from '../src/cab-rides.js'
import { phaseAt } from '../src/signals.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

const idle = new Set()
let reds = 0,
  bends = 0
for (let i = 0; i < pickupAreas.length; i++)
  for (let n = 0; n < 3; n++) {
    const g = new Game()
    assert.ok(visitPickup(g, i, constrain))
    const t = localPickup(g),
      c = t.c
    assert.ok(hail(g, n))
    const { goal, ids } = t.choices[n]
    const path = [ids[0]]
    let stopped = false
    for (let k = 0; k < 7200 && g.shuttle; k++) {
      const turn = c.turn,
        was = turn?.committed,
        seg = c.segment,
        x = c.x,
        y = c.y
      g.step(1 / 90, idle)
      if (k % 230 === 0 || g.shuttle?.hold > 0.78)
        recover(
          JSON.parse(
            JSON.stringify(snapshot(g, null, profile({ cash: g.money }))),
          ),
        )
      assert.ok(Math.hypot(c.x - x, c.y - y) < 2)
      if (c.segment !== seg) path.push(c.d * (c.segment.id + 1))
      if (turn?.light && !was && turn.committed)
        assert.notEqual(phaseAt(turn.light, g.clock), 'red')
      if (
        c.turn?.light &&
        !c.speed &&
        g.shuttle?.car &&
        !g.shuttle.hold &&
        phaseAt(c.turn.light, g.clock) === 'red'
      )
        stopped = true
    }
    assert.deepEqual(path, ids)
    assert.ok(!g.shuttle && g.p.onFoot && dist(g.p, goal) < 40)
    assert.ok(g.traffic.includes(c) && !c.servicePath)
    for (let k = 0; k < 900 && dist(c, goal) < 40; k++) g.step(1 / 90, idle)
    assert.ok(dist(c, goal) >= 40)
    if (stopped) reds++
    bends += path.length - 1
    console.log(
      t.q.name,
      '→',
      goal.name,
      path.length - 1,
      'junctions',
      stopped ? '· red light stop' : '',
    )
  }
assert.ok(reds > 0)
console.log(bends, 'junctions,', reds, 'rides with red light stops')
