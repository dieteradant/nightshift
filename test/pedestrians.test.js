import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { walkers, updateContacts } from '../src/walkers.js'

function approach() {
  const game = new Game()
  game.traffic = []
  Object.assign(game.p, { x: 2340, y: 2860, a: Math.PI + 0.19 })
  return game
}
function drive(g, count, control = 'up') {
  const keys = new Set([control])
  for (let i = 0; i < count; i++) g.step(1 / 90, keys)
}
test('walkers sprint out of the path before contact, then return after a near miss', () => {
  const g = approach()
  drive(g, 95)
  assert.ok([...g.runners.values()].some((r) => Math.hypot(r.x, r.y) > 14))
  assert.equal(g.contacts.size, 0)
  assert.equal(g.heat, 0)
  Object.assign(g.p, { vx: 0, vy: 0, speed: 0 })
  drive(g, 380, 'brake')
  assert.equal(g.runners.size, 0)
  assert.equal(g.police.length, 0)
})
test('actual contact starts pursuit even during the vehicle crash cooldown', () => {
  const g = approach()
  g.invincible = 10
  const notices = []
  g.onEvent = (event, message) => notices.push([event, message])
  drive(g, 165)
  assert.ok(g.contacts.size > 0)
  assert.equal(g.heat, 1)
  assert.equal(g.police.length, 1)
  assert.equal(notices[0][0], 'heat')
  const d = dist(g.p, g.police[0])
  drive(g, 115, 'brake')
  assert.ok(dist(g.p, g.police[0]) < d)
  assert.equal(notices.length, 1)
  drive(g, 350, 'brake')
  assert.equal(notices.at(-1)[0], 'busted')
  assert.equal(g.heat, 0)
})
test('collision detection uses displaced positions, including when reversing', () => {
  const hits = new Map(),
    runners = new Map()
  const t = 2
  const p = { x: 2340, y: 3100, a: 0, vx: 0, vy: 110, speed: 110 }
  let person
  walkers({ ...p, w: 350, h: 350 }, t, (x, y, a, d, id, s, key) => {
    if (!person && Math.abs(x - p.x) < 60 && Math.abs(y - p.y) < 75)
      person = { x, y, key }
  })
  assert.ok(person)
  p.x = person.x + 32
  p.y = person.y - 13
  runners.set(person.key, {
    x: 32,
    y: 0,
    start: t,
    stride: 0,
    dx: 32,
    dy: 0,
    speed: 60,
  })
  updateContacts(hits, runners, p, t, 1 / 90)
  assert.ok(hits.has(person.key))
  assert.ok(!runners.has(person.key))
  assert.equal(hits.get(person.key).x, p.x)
  assert.ok(hits.get(person.key).dy > 0)
})
test('a shoulder beside the car counts as contact but the sprite margin does not', () => {
  const t = 2
  const p = { x: 2340, y: 3100, a: 0, vx: 0, vy: -5, speed: 5 }
  let person
  walkers({ ...p, w: 350, h: 350 }, t, (x, y, a, d, id, scale, key) => {
    if (!person && scale >= 1) person = { x, y, key }
  })
  assert.ok(person)
  p.y = person.y
  function touches(offset) {
    const hits = new Map()
    p.x = person.x + offset
    updateContacts(hits, new Map(), p, t, 1 / 90)
    return hits.has(person.key)
  }
  assert.equal(touches(13), true)
  assert.equal(touches(16), false)
})
