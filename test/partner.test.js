import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { districts } from '../src/turf.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { clearance } from '../src/access.js'
import { recruitTeam } from '../src/partner.js'

const save = (g) =>
  JSON.parse(
    JSON.stringify(snapshot(g, null, profile({ ...g, cash: g.money }))),
  )
const reload = (g) => recover(save(g)).game
function walk(i = 1) {
  const g = new Game()
  g.trust[districts[i].owner] = 2
  g.visitCity(districts[i].pit)
  g.useCar()
  assert.ok(g.p.onFoot)
  return g
}
function run(g, frames, ...input) {
  const keys = new Set(input)
  for (let n = 0; n < frames; n++) g.step(1 / 90, keys)
}
test('local trust and safe free play unlock one partner in each district', () => {
  for (const [i, d] of districts.entries()) {
    const g = walk(i)
    g.trust[d.owner] = 1
    assert.equal(g.callBackup(), false)
    g.trust[d.owner] = 2
    g.heat = 1
    assert.equal(recruitTeam(g), -1)
    g.heat = 0
    assert.ok(g.callBackup())
    assert.equal(g.partner.team, d.owner)
    assert.ok(dist(g.partner, g.p) > 30)
    run(g, 90)
    assert.ok(dist(g.partner, g.p) < 36)
    assert.ok(g.callBackup())
    assert.equal(g.partner, null)
    assert.equal(g.callBackup(), false)
    g.clock = g.recruitReady
    assert.ok(g.callBackup())
    g.trust[d.owner] = 1
    run(g, 1)
    assert.equal(g.partner, null)
  }
})
test('partner walks around a full parked car and catches up after a sprint', () => {
  const g = new Game()
  g.trust[0] = 2
  g.relocate({ x: 1200, y: 3200, a: 0 }, true)
  assert.ok(g.callBackup())
  Object.assign(g.partner, { x: 1200, y: 3270 })
  const car = { x: 1200, y: 3235, a: 0, style: 0, damage: 0 }
  g.parked.push(car)
  g.traffic = []
  let wide = 0
  for (let n = 0; n < 140; n++) {
    run(g, 1)
    const w = g.partner
    wide = Math.max(wide, Math.abs(w.x - car.x))
    assert.ok(clearance(w.x, w.y, car) >= 6)
  }
  assert.ok(wide >= 16 && dist(g.partner, g.p) < 29)
  run(g, 180, 'up', 'boost')
  run(g, 70)
  assert.ok(g.p.y < 3060 && dist(g.p, g.partner) < 29)
})
test('boarding, service cooldown, save and exit preserve one mechanic and the car', () => {
  let g = walk()
  assert.ok(g.callBackup())
  g.useCar()
  run(g, 135)
  assert.ok(g.partner.riding)
  g.pitReady[1] = g.clock + 90
  g.p.damage = 65
  run(g, 75)
  assert.equal(g.p.damage, 65)
  g = reload(g)
  run(g, 70)
  assert.equal(g.p.damage, 35)
  assert.ok(g.assistReady > g.clock + 59)
  assert.equal(dist(g.partner, g.p), 0)
  g = reload(g)
  run(g, 160)
  assert.equal(g.p.damage, 35)
  g.useCar()
  assert.ok(g.partner.onFoot)
  assert.ok(dist(g.partner, g.p) >= 17)
  assert.ok(clearance(g.partner.x, g.partner.y, g.parked.at(-1)) >= 6)
  assert.equal(reload(g).partner.team, 0)
})
test('first aid and armor respect role, max values and shared cooldown', () => {
  for (const id of [3, 4]) {
    const g = walk(id)
    g.vitals.health = 65
    g.vitals.armor = 89
    assert.ok(g.callBackup())
    run(g, 225)
    assert.equal(g.vitals.health, id === 3 ? 90 : 65)
    assert.equal(g.vitals.armor, id === 4 ? 100 : 89)
    const ready = g.assistReady
    assert.ok(ready > g.clock + 58)
    assert.ok(g.callBackup())
    g.clock = g.recruitReady
    assert.ok(g.callBackup())
    run(g, 200)
    assert.equal(g.assistReady, ready)
  }
})
function ambush() {
  const g = new Game()
  g.trust[0] = 2
  g.grudges[1] = 3
  g.relocate({ x: 1420, y: 3500, a: Math.PI / 2 }, true)
  assert.ok(g.callBackup())
  run(g, 88, 'right', 'boost')
  assert.equal(g.fight.actors.length, 2)
  return g
}
test('a saved street encounter keeps the second rival focused on the partner', () => {
  let g = ambush()
  run(g, 72, 'brake')
  assert.ok(g.fight.actors[1].aimsPartner)
  assert.ok(g.partner.rest > 0)
  assert.equal(g.callBackup(), false)
  g = reload(g)
  assert.ok(g.fight.actors[1].aimsPartner)
  run(g, 630, 'brake')
  assert.equal(g.fight, null)
  assert.equal(g.grudges[1], 2)
  assert.ok(g.partner.health < 80 && g.partner.health > 0)
})
test('a knocked down partner leaves without transferring damage to the player', () => {
  const g = ambush()
  g.partner.health = 1
  run(g, 180, 'brake')
  assert.equal(g.partner, null)
  assert.equal(g.vitals.health, 100)
  assert.ok(g.recruitReady > g.clock + 58)
  assert.equal(reload(g).recruitReady, g.recruitReady)
})
test('a partner can be left behind and old saves can still load', () => {
  const g = walk()
  g.callBackup()
  const data = save(g)
  data.world.partner.health = 900
  assert.throws(() => recover(data))
  delete data.world.partner
  delete data.world.recruitReady
  delete data.world.assistReady
  assert.equal(recover(data).game.partner, null)
  g.partner.x -= 350
  run(g, 1)
  assert.equal(g.partner, null)
  assert.ok(g.recruitReady > g.clock)
})
