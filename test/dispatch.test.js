import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import {
  begin,
  buy,
  profile,
  contracts,
  endContract,
  locked,
  settle,
  task,
} from '../src/dispatch.js'
import { board } from '../src/inside.js'

const dt = 1 / 90
const gas = new Set(['up'])
const nitro = new Set(['up', 'boost'])
const brake = new Set(['brake'])
const idle = new Set()

function accept(
  i,
  file = profile({ trust: [6, 6, 6], best: contracts.map(() => 1) }),
) {
  const g = new Game()
  assert.ok(begin(g, file, i))
  return g
}

// Exercise the same movement, doors, police, docking and vehicle controls
// as the player. No teleportation, mocked collisions or off-screen triggers.
function transfer(g) {
  const { p, room, contract } = g,
    step = task(g)
  const keys = new Set(['boost'])
  if (room) {
    if (step.train) {
      if (!room.to) board(g, 12)
    } else if (room.place !== step.inside) g.useCar()
  } else if (g.place === step.inside) g.useCar()
  else {
    // Stay on the sidewalk until clear of the cars on Hanover Street.
    const dx = (contract.step === 3 && p.y < 37266 ? 7030 : step.x) - p.x
    const dy = step.y - p.y
    if (Math.abs(dx) > 2) keys.add(dx > 0 ? 'right' : 'left')
    if (Math.abs(dy) > 2) keys.add(dy > 0 ? 'down' : 'up')
  }
  return keys
}
function steer(g) {
  const keys = new Set(),
    p = g.p,
    step = task(g)
  const target = step.escape ? { x: 4800, y: 1300 } : step
  const d = dist(p, target)
  let a = Math.atan2(target.x - p.x, p.y - target.y) - p.a
  a = Math.atan2(Math.sin(a), Math.cos(a))
  if (Math.abs(a) > 0.025) keys.add(a > 0 ? 'right' : 'left')
  if (step.dock && d < 155) g.useCar()
  else if (step.stop && d < 185) keys.add('brake')
  else if (p.boat) keys.add(Math.abs(a) < 1 ? 'up' : 'brake')
  else if (Math.abs(a) > 0.8) keys.add(p.speed > 50 ? 'brake' : 'up')
  else keys.add(d > 235 || p.speed < 125 ? 'up' : 'brake')
  return keys
}
for (const [i, job] of contracts.entries())
  test(job.name + ' can be completed using player controls', () => {
    const g = accept(i),
      c = g.contract
    if (job.car) {
      assert.ok(g.targetCar?.marked)
      g.useCar()
    }
    for (let n = 0; n < 3400 && !c.result; n++) {
      let keys = nitro
      if (i === 2 && c.step > 0) keys = brake
      if (i === 3) keys = g.p.y < -600 ? brake : gas
      if (i === 4) keys = transfer(g)
      if ([1, 5, 8].includes(i)) keys = steer(g)
      g.step(dt, keys)
    }
    assert.ok(c.result?.success, c.result?.reason || task(g).label)
    assert.equal(g.job, 0)
    assert.equal(g.stop, 0)
    assert.ok(c.result.elapsed > 0)
  })

test('a rival costs trust, jobs lock again, replays restore trust and awards settle once', () => {
  const f = profile()
  assert.ok(!begin(new Game(), f, 1))
  function win(i, t) {
    const g = accept(i, f)
    g.contract.time = t
    endContract(g)
    settle(f, g.contract)
    settle(f, g.contract)
  }
  win(0, 7)
  assert.deepEqual(f.trust, [2, 0, 0])
  assert.equal(f.cash, 800)
  assert.equal(locked(f, 1), false)
  assert.equal(locked(f, 2), true)
  win(6, 9)
  assert.equal(locked(f, 1), true)
  win(0, 8)
  assert.equal(f.best[0], 700)
  assert.equal(f.cash, 2100)
  win(1, 23)
  assert.equal(locked(f, 2), false)
  assert.deepEqual(profile(JSON.parse(JSON.stringify(f))), f)
})
test('abandoning a marked vehicle fails and fast travel cannot skip a job', () => {
  const g = accept(3),
    start = { ...g.p }
  g.visitPark()
  g.visitCity({ x: 0, y: 0, a: 0 })
  g.step(dt, idle)
  assert.equal(g.contract.time, 0)
  assert.equal(g.p.x, start.x)
  g.useCar()
  g.step(dt, idle)
  g.useCar()
  g.step(dt, idle)
  assert.equal(g.contract.result?.success, false)
  const f = profile()
  settle(f, g.contract)
  assert.equal(f.cash, 0)
})
test('timeouts, pace car losses and impacts finish jobs without payment', () => {
  for (const i of [0, 7, 1]) {
    const g = accept(i)
    if (i === 0) g.contract.time = 25
    if (i === 7) g.contract.time = 35
    if (i === 1) g.contract.hits = 3
    g.step(dt, gas)
    assert.equal(g.contract.result?.success, false)
  }
})
test('garage charges once and the installed parts change actual driving', () => {
  const f = profile({ cash: 5200 })
  for (const id of ['turbo', 'brakes', 'nitro']) {
    assert.ok(buy(f, id))
    assert.ok(!buy(f, id))
  }
  assert.equal(f.cash, 0)
  assert.ok(!buy(profile(), 'turbo'))
  const stock = new Game(),
    tuned = new Game()
  tuned.parts = f.garage
  for (const g of [stock, tuned]) for (let i = 0; i < 45; i++) g.step(dt, nitro)
  assert.ok(tuned.p.boost > stock.p.boost && tuned.p.speed > stock.p.speed)
  for (const g of [stock, tuned]) for (let i = 0; i < 36; i++) g.step(dt, brake)
  assert.ok(tuned.p.speed < stock.p.speed)
})
