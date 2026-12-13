import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import {
  condition,
  dent,
  service,
  atBay,
  bays,
  serviceOptions,
} from '../src/service.js'
import { sights } from '../src/places.js'
import { begin, profile } from '../src/dispatch.js'

function tick(g, seconds, controls = []) {
  const keys = new Set(controls)
  for (let i = 0; i < Math.round(90 * seconds); i++) g.step(1 / 90, keys)
}
test('a real crash dents the body, but not a nudge or a second hit in the grace period', () => {
  const g = new Game()
  g.traffic = []
  g.strike(g.p.x, g.p.y, 30)
  assert.equal(condition(g.p), 100)
  Object.assign(g.p, { x: 2400, y: 4550, a: -Math.PI / 2 })
  tick(g, 1, ['up', 'boost'])
  assert.ok(g.p.damage > 5)
  const health = condition(g.p)
  g.strike(g.p.x, g.p.y, 400)
  assert.equal(condition(g.p), health)
  const traffic = {}
  dent(traffic, 300, true)
  const wall = {}
  dent(wall, 300)
  assert.ok(wall.damage > traffic.damage)
})
test('condition and finish follow a parked vehicle through a swap', () => {
  const g = new Game()
  g.traffic = []
  g.p.finish = 4
  g.p.damage = 38
  g.useCar()
  const first = g.parked[0]
  assert.equal(first.finish, 4)
  assert.equal(first.damage, 38)
  assert.equal(g.p.damage, 0)
  const other = {
    x: g.p.x - 14,
    y: g.p.y,
    a: 0,
    style: 2,
    damage: 12,
    speed: 0,
  }
  g.traffic.push(other)
  g.useCar()
  assert.equal(g.p.damage, 12)
  assert.equal(g.p.finish, 0)
  g.p.a = Math.PI
  g.useCar()
  assert.equal(g.targetCar, first)
  g.useCar()
  assert.equal(g.p.damage, 38)
  assert.equal(g.p.finish, 4)
})
test('engine damage limits speed, disables boost and eventually immobilizes the car', () => {
  const g = new Game()
  g.traffic = []
  g.p.damage = 75
  tick(g, 1.3, ['boost', 'up'])
  assert.ok(g.p.speed > 145 && g.p.speed <= 181)
  assert.equal(g.p.boost, 100)
  g.strike(g.p.x, g.p.y, 540)
  assert.equal(condition(g.p), 0)
  tick(g, 3, ['boost', 'up'])
  assert.ok(g.p.speed < 1)
  g.useCar()
  assert.ok(g.p.onFoot)
  assert.equal(condition(g.parked[0]), 0)
})
test('a broke driver can tow, patch and drive away without touching courier progress', () => {
  const g = new Game()
  g.p.damage = 100
  const bay = g.bayRoute.at(-1)
  g.stop = 2
  assert.equal(service(g, 'tow'), true)
  assert.equal(atBay(g.p), bay)
  assert.equal(g.stop, 2)
  assert.equal(service(g, 'tow'), false)
  assert.equal(service(g, 'repair'), false)
  assert.ok(service(g, 'patch'))
  assert.equal(condition(g.p), 45)
  assert.equal(service(g, 'patch'), false)
  assert.equal(g.money, 0)
  tick(g, 0.25, ['up'])
  assert.ok(g.p.speed > 20)
})
test('service cannot be used as a shortcut in a pursuit or a job', () => {
  const g = new Game()
  g.money = 800
  g.p.damage = 100
  g.heat = 1
  assert.equal(service(g, 'tow'), false)
  g.heat = 0
  assert.ok(service(g, 'tow'))
  assert.equal(g.money, 725)
  g.heat = 1
  assert.equal(service(g, 'repair'), false)
  g.heat = 0
  g.p.speed = 50
  assert.equal(service(g, 'paint', 2), false)
  g.p.speed = 0
  assert.ok(service(g, 'repair'))
  assert.equal(g.money, 525)
  assert.ok(service(g, 'paint', 3))
  assert.equal(g.money, 400)
  assert.equal(service(g, 'paint', 3), false)
  assert.equal(service(g, 'paint', 18), false)
  assert.equal(service(g, 'repair'), false)
  assert.equal(g.money, 400)
  assert.equal(g.p.damage, 0)
  const job = new Game()
  assert.ok(begin(job, profile(), 0))
  job.p.damage = 100
  assert.equal(serviceOptions(job), null)
  assert.equal(service(job, 'tow'), false)
  tick(job, 0.2, ['up'])
  assert.equal(job.contract.result.success, false)
})
test('all twenty service bays have room for a car and allow repairs', () => {
  assert.equal(bays.length, 20)
  const g = new Game()
  for (const b of bays) {
    g.visitCity(b)
    assert.ok(constrain(g.p), b.name)
    assert.ok(dist(g.p, b) < 0.01, b.name)
    assert.equal(atBay(g.p), b)
    g.p.damage = 25
    g.money = 50
    assert.ok(service(g, 'repair'), b.name)
    assert.equal(condition(g.p), 100)
    assert.equal(g.money, 0)
  }
})
test('the service detour uses downtown street links and never completes a courier checkpoint', () => {
  const g = new Game()
  assert.equal(service(g, 'route'), true)
  assert.equal(g.bayRoute.at(-1).name, 'Seventh Ave')
  const goal = g.goal
  Object.assign(g.p, { x: 2342, y: 2450 })
  g.advance()
  assert.deepEqual(g.goal, goal)
  for (const target of sights) {
    g.visitCity(target)
    assert.ok(!g.findBay)
    assert.ok(service(g, 'route'))
    const path = g.bayRoute
    assert.ok(bays.includes(path.at(-1)))
    assert.equal(path[0], g.p)
    if (
      target.name === 'Financial District' ||
      target.name === 'Lower East Side'
    ) {
      assert.ok(path.length > 2)
      for (let i = 1; i < path.length - 2; i++) {
        assert.ok(
          path[i].links.some(
            (r) => r.start === path[i + 1] || r.end === path[i + 1],
          ),
        )
      }
    }
  }
})

test('drive the marked route from Hanover Street to the Wall Street bay and pay for service', () => {
  const g = new Game(),
    p = g.p
  g.visitCity(sights.find((s) => s.name === 'Financial District'))
  g.money = 500
  g.p.damage = 30
  assert.ok(service(g, 'route'))
  for (let i = 0; i < 90 * 18; i++) {
    const q = g.bayRoute[1]
    const angle = Math.atan2(q.x - p.x, p.y - q.y) - p.a
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
    const keys = new Set()
    if (Math.abs(delta) > 0.05) keys.add(delta > 0 ? 'right' : 'left')
    if (atBay(p) || (p.speed > 60 && Math.abs(delta) > 1.1)) keys.add('brake')
    else if (p.speed < 112) keys.add('up')
    g.step(1 / 90, keys)
    if (serviceOptions(g).ready) break
  }
  assert.equal(atBay(p)?.name, 'Wall St')
  assert.ok(service(g, 'repair'))
  assert.equal(g.money, 440)
  assert.equal(condition(p), 100)
  assert.equal(g.findBay, false)
})
