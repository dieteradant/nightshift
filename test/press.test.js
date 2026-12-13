import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { scrapPlots } from '../src/island.js'
import { quote } from '../src/salvage.js'
import {
  visitPress,
  usePress,
  pressStatus,
  onPad,
  tickPresses,
  crushedAt,
  readyAt,
} from '../src/press.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'

function save(g) {
  return JSON.parse(
    JSON.stringify(
      snapshot(
        g,
        null,
        profile({ cash: g.money, radio: g.radio, salvage: g.salvage }),
      ),
    ),
  )
}
function frames(g, n, key) {
  const keys = new Set(key ? [key] : [])
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
function arrive() {
  const g = new Game()
  assert.ok(visitPress(g, 0))
  assert.ok(g.p.onFoot)
  return g
}
test('salvage gates open onto the road and machinery leaves a clear path to the bin', () => {
  for (const plot of scrapPlots) {
    const blocked = (x, y, foot) => {
      const at = plot.point(x, y),
        p = { ...at }
      return !(foot ? constrain(p, 4, 4) : constrain(p)) || dist(at, p) > 0.01
    }
    for (let y = 0; y <= 200; y += 5) assert.ok(!blocked(0, y), plot.name)
    for (let x = -25; x <= 85; x += 5)
      assert.ok(!blocked(x, -6, true), plot.name)
    assert.ok(blocked(-84, -73, true))
  }
})
test('drive each street model through a gate, exit before recycling and collect its part once', () => {
  const parts = [
    'armor',
    'guard',
    'rush',
    'jump',
    'kit',
    'life',
    'guard',
    'rush',
  ]
  for (const [style, type] of parts.entries()) {
    const g = new Game(),
      plot = scrapPlots[style % scrapPlots.length]
    Object.assign(g.p, { style, finish: 2 })
    assert.ok(visitPress(g, plot.id))
    for (let i = 0; i < 250 && plot.local(g.p).y > 38; i++) frames(g, 1, 'up')
    frames(g, 65, 'brake')
    assert.ok(onPad(plot, g.p))
    assert.equal(usePress(g), false)
    const deal = quote(g)
    g.useCar()
    frames(g, 54)
    assert.ok(g.p.onFoot)
    assert.equal(pressStatus(g).deal.pay, deal.pay)
    assert.ok(usePress(g))
    assert.equal(usePress(g), false)
    const bay = g.presses[plot.id]
    assert.equal(bay.job.style, style)
    assert.equal(bay.job.finish, 2)
    g.clock += readyAt + 0.01
    tickPresses(g)
    assert.equal(g.money, deal.pay)
    assert.equal(g.salvage[style], 1)
    assert.equal(usePress(g), false)
    Object.assign(g.p, plot.bin)
    g.vitals.health = 50
    assert.equal(pressStatus(g).bonus.type, type)
    assert.ok(usePress(g))
    if (type === 'armor') assert.equal(g.vitals.armor, 50)
    else if (type === 'kit') assert.equal(g.vitals.health, 90)
    else if (type === 'life') assert.equal(g.vitals.lives, 4)
    else assert.equal(g.power.type, type)
    assert.equal(bay.job, null)
    assert.equal(usePress(g), false)
  }
})
test('a save during the lift pays at compression and a save on the conveyor never pays twice', () => {
  let g = arrive()
  assert.equal(pressStatus(g).deal.pay, 346)
  assert.ok(usePress(g))
  g.clock += crushedAt - 0.01
  tickPresses(g)
  assert.equal(g.money, 0)
  g = recover(save(g)).game
  frames(g, 2)
  assert.equal(g.money, 346)
  assert.equal(g.salvage[3], 1)
  g = recover(save(g)).game
  frames(g, 250)
  assert.equal(g.money, 346)
  assert.equal(g.salvage[3], 1)
  frames(g, 225, 'right')
  assert.ok(usePress(g))
  g = recover(save(g)).game
  assert.deepEqual(g.power, { type: 'jump', left: 3 })
  assert.ok(visitPress(g, 0))
  assert.equal(g.presses[0].stock, false)
  assert.equal(usePress(g), false)
})
test('separate yards retain unclaimed parts and offer a sale when the slot is occupied', () => {
  let g = arrive()
  assert.ok(usePress(g))
  assert.ok(visitPress(g, 1))
  assert.ok(usePress(g))
  g.clock += readyAt
  tickPresses(g)
  g = recover(save(g)).game
  const before = g.money
  Object.assign(g.p, scrapPlots[1].bin)
  assert.ok(usePress(g))
  assert.equal(g.power.type, 'rush')
  assert.ok(visitPress(g, 0))
  Object.assign(g.p, scrapPlots[0].bin)
  assert.match(pressStatus(g).action, /Sell part/)
  assert.ok(usePress(g))
  assert.equal(g.money, before + 80)
  assert.equal(g.power.type, 'rush')
  assert.equal(usePress(g), false)
})
test('a press ignores protected vehicles, overlapping cars and hidden prompts', () => {
  const g = arrive(),
    car = pressStatus(g).car
  for (const key of [
    'space',
    'crew',
    'crewLoan',
    'loan',
    'marked',
    'unitLoan',
    'banked',
    'precinct',
    'site',
    'breakdown',
    'blaze',
    'extraction',
    'boostTarget',
    'boat',
    'deck',
    'bridge',
    'courtesy',
    'cargoId',
  ]) {
    car[key] = true
    assert.equal(usePress(g), false, key)
    delete car[key]
  }
  car.space = 0
  assert.equal(usePress(g), false)
  delete car.space
  g.parked.push({ ...car })
  assert.equal(usePress(g), false)
  g.parked.pop()
  for (const key of ['heat', 'contract', 'findBay', 'scout', 'towed']) {
    const old = g[key]
    g[key] = key === 'scout' ? 0 : true
    assert.equal(usePress(g), false, key)
    g[key] = old
  }
  assert.equal(pressStatus(g).car, car)
  assert.ok(usePress(g))
})
test('old saves gain empty presses and inconsistent jobs are rejected', () => {
  const g = arrive()
  assert.ok(usePress(g))
  const data = save(g)
  for (const change of [
    { paid: true },
    { style: 9 },
    { at: g.clock + 1 },
    { x: 30 },
    { damage: -1 },
  ]) {
    const bad = structuredClone(data)
    Object.assign(bad.world.presses[0].job, change)
    assert.throws(() => recover(bad), /Incompatible/)
  }
  delete data.world.presses
  assert.ok(recover(data).game.presses.every((b) => b.stock && !b.job))
})
