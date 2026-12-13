import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, constrain, dist } from '../src/game.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { offset } from '../src/freight.js'
import { driveSegment } from '../src/avenues.js'
import { along, nearest, project } from '../src/island.js'
import { recyclable } from '../src/models.js'
import { nearbyCar } from '../src/access.js'
import {
  dispatchTow,
  drivingTow,
  useLift,
  customer,
  nextCall,
  wrecker,
  towable,
} from '../src/tow.js'
const save = (g) =>
  JSON.parse(
    JSON.stringify(
      snapshot(
        g,
        null,
        profile({ cash: g.money, radio: g.radio, lockup: g.lockup }),
      ),
    ),
  )
function start() {
  const g = new Game()
  assert.ok(dispatchTow(g, constrain))
  assert.ok(drivingTow(g))
  return g
}
test('roadside call leaves the original car parked and reserves a single disabled customer', () => {
  const g = start()
  const target = customer(g)
  assert.equal(g.goal, target)
  assert.equal(target.damage, 100)
  assert.ok(!recyclable(target))
  assert.ok(g.parked.some((c) => c.style === 9))
  assert.ok(dispatchTow(g, constrain))
  assert.equal(customer(g), target)
  assert.equal(g.parked.filter((c) => c.breakdown != null).length, 1)
  assert.equal(nearbyCar({ ...g, p: { ...target, onFoot: true } }), null)
  g.p.speed = 21
  assert.ok(!useLift(g, constrain))
  g.p.speed = 0
  g.p.a += Math.PI
  assert.ok(!useLift(g, constrain))
  g.p.a -= Math.PI
  assert.ok(useLift(g, constrain))
  assert.equal(g.towed, target)
  assert.equal(g.goal, nextCall(g).bay)
  assert.ok(!dispatchTow(g, constrain))
})
test('a stopped William Street queue pulls away as the lift clears its lane', () => {
  const g = start(),
    t = customer(g)
  const r = nearest(t),
    d = Math.sign(Math.cos(t.a - r.a))
  const s = project(t, r) - d * 115
  const c = {
    ...along(r, s, 18 * d),
    segment: r,
    s,
    d,
    speed: 70,
    pace: 95,
    choose: () => 0.5,
  }
  const dt = 1 / 90
  const drive = (i) => driveSegment(c, dt, g.p, i * dt, [c], g.parked)
  for (let i = 0; i < 180; i++) drive(i)
  assert.equal(c.speed, 0)
  assert.ok(c.braking && dist(c, t) > 54)
  assert.ok(useLift(g, constrain))
  for (let i = 180; i < 265; i++) {
    g.move(dt, new Set(['up']))
    drive(i)
    assert.ok(dist(c, t) > 54)
  }
  assert.ok(c.speed > 30)
})
test('an angled, moving rig restores its real vehicle, detaches on exit and cannot jump via map', () => {
  let g = start()
  assert.ok(useLift(g, constrain))
  for (let i = 0; i < 61; i++)
    g.move(1 / 90, new Set(i < 48 ? ['up'] : ['up', 'right']))
  assert.ok(Math.abs(g.p.a - g.towed.a) > 0.05)
  const before = save(g)
  g = recover(before).game
  assert.equal(g.towed, customer(g))
  assert.ok(dist(offset(g.p, -21), offset(g.towed, 35)) < 1e-5)
  before.world.parked[before.world.towed].x += 6
  assert.throws(() => recover(before), /Incompatible/)
  g.p.speed = g.p.vx = g.p.vy = 0
  g.useCar()
  assert.ok(g.p.onFoot && !g.towed)
  assert.equal(g.targetCar.style, wrecker)
  g.useCar()
  assert.ok(useLift(g, constrain))
  const parked = { ...g.towed }
  g.visitCity({ x: 1200, y: 500, a: 0, name: 'Travel' })
  assert.ok(!g.towed)
  assert.equal(dist(customer(g), parked), 0)
  assert.equal(g.money, 0)
})
test('a personal tow preserves the paint, garage slot, fuel and wear without collecting a bounty', () => {
  let g = start()
  const owned = {
    ...offset(g.p, -56),
    style: 4,
    space: 0,
    parked: true,
    speed: 0,
    fuel: 35,
    finish: 2,
    damage: 86,
  }
  g.parked = g.parked.filter((c) => c !== customer(g))
  g.parked.push(owned)
  g.lockup.cars[0] = { style: 4, fuel: 35, finish: 2, damage: 86 }
  assert.ok(useLift(g, constrain))
  g = recover(save(g)).game
  const car = g.towed
  assert.deepEqual(
    [car.space, car.style, car.fuel, car.finish, car.damage],
    [0, 4, 35, 2, 86],
  )
  const bay = g.goal
  Object.assign(car, offset(bay, 0))
  Object.assign(g.p, offset(bay, 56))
  assert.ok(useLift(g, constrain))
  assert.ok(g.parked.includes(car))
  assert.equal(g.money, 0)
  for (const except of [
    { blaze: {} },
    { style: 16 },
    { boostTarget: true },
    { site: 0 },
    { unitLoan: true },
    { crewLoan: 0 },
  ])
    assert.ok(!towable({ ...car, ...except }))
})
test('only the customer car inside the service bay earns a single payout', () => {
  let g = start()
  const job = nextCall(g)
  assert.ok(useLift(g, constrain))
  Object.assign(g.p, offset(job.bay, -30))
  Object.assign(g.towed, offset(g.p, -56))
  assert.ok(useLift(g, constrain))
  assert.equal(g.money, 0)
  assert.ok(useLift(g, constrain))
  Object.assign(g.towed, offset(job.bay, 0))
  Object.assign(g.p, offset(job.bay, 56))
  g.heat = 1
  assert.ok(!useLift(g, constrain))
  g.heat = 0
  assert.ok(useLift(g, constrain))
  assert.ok(!customer(g) && !g.towed)
  assert.ok(!useLift(g, constrain))
  g = recover(save(g)).game
  assert.equal(g.money, job.pay)
  assert.equal(g.recoveries, 1)
  assert.notEqual(nextCall(g), job)
})
