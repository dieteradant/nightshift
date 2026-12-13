import test from 'node:test'
import assert from 'node:assert/strict'
import { clearance, walk } from '../src/access.js'
import { Game, dist } from '../src/game.js'
import { bridges, bridgeLevel, elevation } from '../src/terrain.js'

function move(game, count, ...buttons) {
  const keys = new Set(buttons)
  for (let i = 0; i < count; i++) game.step(1 / 90, keys)
}

test('exit, move independently, return and drive the same car', () => {
  const game = new Game()
  game.traffic = []
  game.p.boost = 38
  const origin = { ...game.p }
  game.useCar()
  const car = game.parked[0]
  assert.equal(dist(car, origin), 0)
  assert.equal(game.targetCar, car)
  assert.ok(game.p.onFoot)
  const start = { ...game.p }
  move(game, 90, 'left', 'up')
  assert.ok(Math.abs(dist(game.p, start) - 44) < 0.001)
  assert.equal(game.targetCar, null)
  game.useCar()
  assert.ok(game.p.onFoot)
  move(game, 46, 'right', 'down', 'boost')
  assert.ok(dist(game.p, start) < 1)
  assert.equal(dist(car, origin), 0)
  game.useCar()
  assert.equal(game.parked.length, 0)
  assert.equal(game.p.boost, 38)
  assert.equal(game.p.onFoot, false)
  move(game, 40, 'up')
  assert.ok(dist(game.p, origin) > 10)
})

test('moving exit brakes automatically, then leaves a solid parked car', () => {
  const game = new Game()
  game.traffic = []
  Object.assign(game.p, { a: 0, speed: 135, vy: -135 })
  game.useCar()
  assert.ok(game.exiting && !game.p.onFoot)
  move(game, 120)
  assert.ok(game.p.onFoot)
  const car = game.parked[0]
  move(game, 55, 'right')
  assert.ok(car.x - game.p.x >= 15)
  assert.equal(game.heat, 0)
  assert.equal(game.contacts.size, 0)
})

test('all traffic types transfer their appearance and leave the simulation lane', () => {
  const game = new Game()
  const cars = [
    game.traffic.find((c) => c.diagonal),
    game.traffic.find((c) => c.road),
  ]
  for (let style = 0; style < 8; style++)
    cars.push(game.traffic.find((c) => c.vertical && c.style === style))
  game.traffic = cars.slice()
  game.useCar()
  for (const car of cars) {
    Object.assign(game.p, {
      x: car.x + 19 * Math.cos(car.a),
      y: car.y + 19 * Math.sin(car.a),
    })
    assert.equal(game.targetCar, car)
    game.useCar()
    assert.equal(game.p.style, car.style)
    assert.equal(game.p.a, car.a)
    assert.equal(dist(game.p, car), 0)
    assert.ok(!game.traffic.includes(car))
    assert.ok(!car.lane?.includes(car))
    game.useCar()
    assert.ok(game.p.onFoot)
  }
  assert.equal(game.parked.length, 11)
})

test('a cruiser can be taken without erasing an active pursuit', () => {
  const game = new Game()
  game.traffic = []
  game.alertPolice('Pursuit')
  game.useCar()
  move(game, 90, 'left')
  const cruiser = game.police[0]
  Object.assign(cruiser, { x: game.p.x, y: game.p.y - 47, a: Math.PI })
  game.useCar()
  assert.equal(game.p.style, 8)
  assert.equal(game.p.onFoot, false)
  assert.equal(game.heat, 1)
  move(game, 10, 'up')
  assert.ok(!game.police.includes(cruiser))
  assert.ok(game.p.speed > 0)
})

test('pedestrian stays grounded and cannot take cars on another bridge level', () => {
  const game = new Game()
  game.traffic = []
  game.visitPark()
  game.useCar()
  move(game, 110, 'up', 'boost')
  assert.equal(game.p.air, 0)
  assert.equal(game.p.ground, elevation(game.p.x, game.p.y))
  const b = bridges[0]
  Object.assign(game.p, { x: b.x, y: b.y, bridge: b, lowerLevel: false })
  bridgeLevel(game.p)
  game.traffic.push({ x: b.x, y: b.y, a: b.lower, road: b.cut, style: 2 })
  assert.equal(game.targetCar, null)
  game.p.lowerLevel = true
  bridgeLevel(game.p)
  assert.equal(game.targetCar, game.traffic[0])
  game.useCar()
  assert.ok(game.p.under)
})

test('take a passing taxi on Broadway and drive off without moving the original car', () => {
  const game = new Game()
  move(game, 135)
  game.useCar()
  const taxi = game.targetCar
  const original = game.parked[0]
  assert.ok(game.traffic.includes(taxi))
  assert.ok(taxi.diagonal)
  const origin = { ...original }
  game.useCar()
  assert.equal(game.p.style, taxi.style)
  move(game, 60, 'up')
  assert.ok(dist(game.p, taxi) > 25)
  assert.equal(dist(original, origin), 0)
  assert.ok(!taxi.lane.includes(taxi))
})

test('walking down an angled door slides to the end without entering the car', () => {
  for (const sign of [-1, 1]) {
    const g = new Game()
    const p = g.p
    const car = { x: p.x, y: p.y, a: sign * 0.31 }
    g.traffic = []
    g.parked = [car]
    Object.assign(p, {
      onFoot: true,
      x: car.x - sign * 15.05 * Math.cos(car.a),
      y: car.y - sign * 15.05 * Math.sin(car.a),
    })
    const input = new Set(['down'])
    for (let n = 0; n < 100; n++) {
      walk(g, 1 / 90, input, () => true)
      assert.ok(clearance(p.x, p.y, car) >= 5)
      assert.ok(p.speed <= 44.001)
    }
    assert.ok(p.y - car.y > 33)
    assert.ok(Math.abs(car.x - p.x) > 20)
  }
})
