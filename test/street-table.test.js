import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { sights, streetViews } from '../src/places.js'
import { StreetTable } from '../src/street-table.js'

function drive(place, heat) {
  const g = new Game()
  g.visitCity(place)
  g.heat = heat
  const keys = new Set(['up'])
  const log = []
  for (let i = 0; i < 540; i++) {
    i % 200 > 150 ? keys.add('right') : keys.delete('right')
    g.vitals.health = 100
    g.p.damage = 0
    g.step(1 / 90, keys)
    if (i % 60 === 59)
      log.push(g.traffic.map((c) => [c.x, c.y, c.a, c.speed, !!c.braking]))
  }
  assert.ok(g.traffic.filter((c) => c.segment).length > 40)
  return log
}

test('skipping irrelevant cars never changes how traffic moves', () => {
  const { relevant } = StreetTable.prototype
  for (const [place, heat] of [
    [sights[2], 0],
    [streetViews.at(-1), 3],
  ]) {
    let kept = 0,
      total = 0
    try {
      StreetTable.prototype.relevant = function (...args) {
        const out = relevant.apply(this, args)
        kept += out.length
        total += this.cars.length
        return out
      }
      const filtered = drive(place, heat)
      StreetTable.prototype.relevant = function () {
        return this.cars
      }
      assert.deepEqual(filtered, drive(place, heat))
    } finally {
      StreetTable.prototype.relevant = relevant
    }
    assert.ok(kept < total / 4, kept + ' of ' + total)
  }
})
