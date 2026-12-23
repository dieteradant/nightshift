import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist, route } from '../src/game.js'
import { core, onLand, span } from '../src/island.js'
import { snapshot, recover } from '../src/checkpoint.js'

const spots = {
  midtown: { x: 3650, y: 1100 },
  park: { x: 1200, y: -15000 },
  soho: { x: 4490, y: 25800 },
  wallStreet: { x: 5840, y: 36900 },
  uptownEast: { x: 8750, y: -10100 },
  brooklyn: { x: 15800, y: 39500 },
}
const length = (path) =>
  path.slice(1).reduce((sum, q, i) => sum + dist(path[i], q), 0)

test('map pins snap to named streets and routes reach every part of the city', () => {
  for (const [from, start] of Object.entries(spots))
    for (const [to, end] of Object.entries(spots)) {
      if (from === to) continue
      const g = new Game()
      assert.ok(g.setWaypoint(start), from)
      assert.ok(g.waypoint.name, from)
      const p = { ...g.waypoint, way: undefined, a: 0 }
      assert.ok(g.setWaypoint(end), to)
      const goal = g.waypoint
      assert.ok(dist(goal, end) < 900)
      const path = route(p, goal)
      const label = from + ' to ' + to
      assert.equal(path[0], p)
      assert.equal(path.at(-1), goal, label)
      // Follows streets: longer than the bearing without wandering off.
      assert.ok(length(path) < dist(p, goal) * 1.9 + 900, label)
      if (dist(p, goal) > 6000) assert.ok(path.length > 4, label)
      for (const q of path) assert.ok(core(q) || onLand(q) || nearBridge(q))
    }
})
const nearBridge = (q) =>
  Math.min(dist(q, span), dist(q, { x: span.u, y: span.v })) < 130

test('a route to Brooklyn takes the bridge and survives being on the deck', () => {
  const g = new Game()
  g.setWaypoint(spots.brooklyn)
  const onBridge = route(
    { x: span.cx, y: span.cy, a: span.a, deck: true },
    g.waypoint,
  )
  assert.ok(dist(onBridge[1], { x: span.u, y: span.v }) < 40)
  const path = route(g.p, g.waypoint)
  assert.ok(path.some((q) => dist(q, span) < 130))
  assert.ok(path.some((q) => dist(q, { x: span.u, y: span.v }) < 130))
})

test('pins ignore the river, pause courier progress, clear on arrival and persist', () => {
  const g = new Game()
  const pickup = g.goal
  assert.equal(g.setWaypoint({ x: -7600, y: 22700 }), false)
  assert.equal(g.setWaypoint({ x: NaN, y: 0 }), false)
  assert.equal(g.waypoint, null)
  assert.ok(g.setWaypoint(spots.soho))
  assert.equal(g.goal, g.waypoint)
  const copy = recover(
    JSON.parse(JSON.stringify(snapshot(g, null, { cash: 0 }))),
  ).game
  assert.ok(dist(copy.waypoint, g.waypoint) < 2)
  assert.equal(copy.waypoint.name, g.waypoint.name)
  Object.assign(g.p, { x: pickup.x, y: pickup.y })
  g.advance()
  assert.equal(g.stop, 0)
  Object.assign(g.p, { x: g.waypoint.x + 20, y: g.waypoint.y })
  g.advance()
  assert.equal(g.waypoint, null)
  assert.equal(g.stop, 0)
  assert.ok(g.setWaypoint(spots.midtown))
  assert.ok(g.setWaypoint(null))
  Object.assign(g.p, { x: pickup.x, y: pickup.y + 200 })
  assert.deepEqual(g.goal, pickup)
})
