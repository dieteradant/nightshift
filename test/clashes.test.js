import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { localDistrict } from '../src/turf.js'
import {
  visitClash,
  backCrew,
  canBack,
  challenger,
  corners,
  tickClash,
  cornerReady,
} from '../src/clashes.js'

const raw = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile(g))))
const dt = 1 / 90,
  idle = new Set()
function arrive(id = 2) {
  const g = new Game()
  assert.ok(visitClash(g, id, constrain))
  return g
}
function tick(g, seconds = dt) {
  for (let f = 0; f < Math.round(seconds / dt); f++) {
    g.clock += dt
    tickClash(g, dt, idle, constrain)
  }
}
test('each corner starts on approach, with its current owner and a different challenger', () => {
  for (const [id, q] of corners.entries()) {
    assert.equal(localDistrict(q), id)
    const g = new Game()
    g.relocate({ ...q, y: q.y + 170 }, true)
    const owner = (g.turf.owners[id] = (g.turf.owners[id] + 1) % 3)
    g.p.speed = 40
    tick(g)
    assert.deepEqual(
      g.clash?.actors.map((o) => o.team),
      [owner, challenger(owner, id)],
    )
    assert.ok(!canBack(g))
    Object.assign(g.p, q)
    assert.ok(canBack(g))
    g.heat = 1
    tick(g)
    assert.equal(g.clash, null)
  }
})
test('a driver can watch, but driving into the duel sends both people running', () => {
  const g = new Game(),
    q = corners[2]
  g.relocate({ ...q, y: q.y + 120 }, false)
  g.p.speed = 55
  tick(g)
  assert.ok(g.clash)
  assert.ok(!backCrew(g, 0))
  const o = g.clash.actors[0]
  g.p.x = o.x
  g.p.y = o.y + 25
  tick(g)
  assert.equal(g.clash, null)
  assert.equal(g.encounters.drivers.filter((d) => d.fleeing).length, 2)
  assert.ok(!cornerReady(g, 2))
  const next = recover(raw(g)).game
  assert.deepEqual(next.clashReady, g.clashReady)
  next.clock += 31
  assert.ok(cornerReady(next, 2))
})
test('joining a clash keeps the ongoing fight and walking away changes no trust', () => {
  const g = arrive()
  tick(g, 3)
  const { actors } = g.clash
  assert.ok(actors.every((o) => o.health < 56))
  assert.ok(backCrew(g, 1))
  assert.ok(!backCrew(g, 0))
  assert.equal(g.fight.clash.ally, actors[1])
  assert.equal(g.fight.actors[0], actors[0])
  g.p.y += 250
  tick(g)
  assert.equal(g.fight, null)
  assert.ok(!visitClash(g, 2, constrain))
  assert.deepEqual(g.trust, [0, 0, 0])
  assert.deepEqual(g.grudges, [0, 0, 0])
})
test('an ally winning alone or losing after help earns no trust', () => {
  for (const lost of [false, true]) {
    const g = arrive()
    backCrew(g, 0)
    if (lost) {
      g.fight.clash.hit = true
      g.fight.clash.ally.health = 0
    }
    tick(g, 20)
    assert.equal(g.fight, null)
    assert.deepEqual(g.trust, [0, 0, 0])
    assert.deepEqual(g.grudges, [0, 0, 0])
  }
})
test('a win settles an old feud and takes rival trust before creating a grudge', () => {
  const g = arrive()
  backCrew(g, 0)
  g.trust[2] = 2
  g.grudges[1] = 2
  g.fight.clash.hit = true
  g.fight.actors[0].health = 0
  tick(g, 2)
  assert.deepEqual(g.trust, [0, 1, 1])
  assert.deepEqual(g.grudges, [0, 0, 0])
})
test('old saves keep all six corners, inconsistent teams, roles and cooldowns are rejected', () => {
  const g = arrive()
  const old = raw(g)
  delete old.world.clash
  delete old.world.clashReady
  assert.deepEqual(recover(old).game.clashReady, [0, 0, 0, 0, 0, 0])
  const data = raw(g)
  data.world.clash.actors[1].team = data.world.clash.owner
  assert.throws(() => recover(data))
  backCrew(g, 1)
  for (const alter of [
    (w) => (w.clashReady[2] = 400),
    (w) => (w.fight.clash.ally.team = w.fight.team),
    (w) => (w.fight.clash.hit = 1),
    (w) => (w.fight.clash.ally.x += 500),
    (w) => (w.fight.actors[0].team = 8),
  ]) {
    const bad = raw(g)
    alter(bad.world)
    assert.throws(() => recover(bad))
  }
})
