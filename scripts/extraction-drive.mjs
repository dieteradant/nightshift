import { Game } from '../src/game.js'
import { extractions } from '../src/extraction.js'
import { visitExtraction } from '../src/encounters.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import assert from 'node:assert/strict'

function reload(g) {
  return recover(
    JSON.parse(
      JSON.stringify(
        snapshot(g, null, profile({ cash: g.money, radio: g.radio })),
      ),
    ),
  ).game
}
for (const [id, q] of extractions.entries()) {
  let g = new Game()
  assert.ok(visitExtraction(g, id))
  let pulling = false,
    carrying = false,
    after = false
  for (let frame = 0; frame < 1900; frame++) {
    const active = g.encounters.active
    const keys = new Set()
    if (active) {
      const dx = g.goal.x - g.p.x,
        dy = g.goal.y - g.p.y
      if (Math.abs(dx) > 3) keys.add(dx > 0 ? 'right' : 'left')
      if (Math.abs(dy) > 3) keys.add(dy > 0 ? 'down' : 'up')
      keys.add('brake')
      if (!pulling && active.hold > 0.42) {
        g = reload(g)
        pulling = true
      }
      if (!carrying && active.stage === 'carry') {
        g = reload(g)
        carrying = true
      }
    }
    g.step(1 / 90, keys)
    if (process.env.DEBUG && frame % 90 === 0)
      console.log(
        frame,
        g.p.x,
        g.p.y,
        g.encounters.active?.stage,
        g.bursts.length,
        g.money,
      )
    if (!after && g.bursts.length) {
      after = true
      g = reload(g)
    }
    if (!g.encounters.active && after) break
  }
  console.log(q.name, g.money, g.vitals.health, pulling, carrying, after)
  assert.ok(pulling && carrying && after)
  assert.equal(g.money, q.pay)
  assert.equal(g.encounters.saved, 1)
  assert.equal(g.vitals.health, 100)
}
