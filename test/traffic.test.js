import test from 'node:test'
import assert from 'node:assert/strict'
import { along, gap, roads } from '../src/island.js'
import { driveSegment, directTurn } from '../src/avenues.js'
import { signalAt, isRed, phaseAt } from '../src/signals.js'
import { wallContact } from '../src/lots.js'

const dt = 1 / 90
const player = { x: 0, y: 0 }
const wall = roads.find(
  (r) => r.name === 'Wall St' && r.x === 6698 && r.u === 7016,
)
const hanover = wall.end.links.find((r) => r.name === 'Hanover St')
const east = wall.end.links.find((r) => r.name === 'Wall St' && r !== wall)

function car(segment, d, s, roll = 0) {
  const pos = along(segment, s, 18 * d)
  if (d < 0) pos.a += Math.PI
  return { ...pos, segment, d, s, speed: 74, pace: 105, choose: () => roll }
}

test('Wall Street lights agree in both directions and never give Hanover a conflicting green', () => {
  const a = signalAt(wall, 1),
    b = signalAt(east, -1),
    cross = signalAt(hanover, -1)
  assert.equal(a.bar, wall.sections[0][1] - 29)
  assert.equal(b.bar, east.sections[0][0] + 29)
  let green = 0,
    clearance = 0
  for (let i = 0; i < 160; i++) {
    const t = i / 10
    assert.equal(isRed(a, t), isRed(b, t))
    assert.ok(isRed(a, t) || isRed(cross, t))
    if (!isRed(a, t)) green++
    if (isRed(a, t) && isRed(cross, t)) clearance++
  }
  assert.ok(green > 0 && clearance > 0)
})

test('cars stop short of the painted bar, queue, and start again on green', () => {
  for (const [r, d] of [
    [wall, 1],
    [east, -1],
  ]) {
    const light = signalAt(r, d)
    const stop = light.bar - d * 26
    const front = car(r, d, stop - d * 90, 0.99),
      back = car(r, d, stop - d * 165, 0.99)
    const cars = [front, back]
    const red = (24 - light.offset) % 16
    for (let i = 0; i < 360; i++)
      for (const c of cars) driveSegment(c, dt, player, red + i * dt, cars)
    assert.equal(front.speed, 0)
    assert.equal(back.speed, 0)
    assert.ok(front.braking && back.braking)
    assert.ok(Math.abs(front.s - stop) < 0.01)
    assert.ok((front.s - back.s) * d >= 54.99)
    for (let i = 0; i < 80; i++)
      for (const c of cars) driveSegment(c, dt, player, red + 8 + i * dt, cars)
    assert.ok(front.speed > 40 && back.speed > 0)
  }
})

test('opposing approaches can turn left or right into Hanover on continuous curves', () => {
  const indicators = new Set()
  for (const [r, d] of [
    [wall, 1],
    [east, -1],
  ]) {
    const signal = signalAt(r, d)
    const c = car(r, d, signal.bar - d * 45, d === 1 ? 0 : 0.99)
    let turned = false
    const start = ((32 - signal.offset) % 16) + 5.9
    for (let i = 0; i < 500 && c.segment === r; i++) {
      const { x, y, a } = c
      driveSegment(c, dt, player, start + i * dt, [c])
      if (c.indicator) indicators.add(c.indicator)
      const angle = Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a))
      if (Math.abs(angle) > 0.001) turned = true
      assert.ok(Math.abs(angle) < 0.06)
      assert.ok(Math.hypot(c.x - x, c.y - y) < 1.4)
      assert.ok(Math.min(gap(c, r), gap(c, hanover)) < 34)
      assert.ok(!wallContact(c, 10, 22))
    }
    assert.ok(turned)
    assert.equal(c.segment.id, hanover.id)
    assert.ok(c.speed > 40)
  }
  assert.deepEqual(indicators, new Set([-1, 1]))
})

test('a blocked departure lane holds traffic outside the intersection', () => {
  const signal = signalAt(wall, 1)
  const c = car(wall, 1, signal.bar - 60)
  const queue = car(hanover, 1, 80)
  queue.speed = 0
  for (let i = 0; i < 150; i++)
    driveSegment(c, dt, player, 7 + i * dt, [c, queue])
  assert.equal(c.speed, 0)
  assert.ok(!c.turn.committed)
  assert.ok(Math.abs(c.s - signal.bar + 26) < 0.01)
  for (let i = 0; i < 60; i++) driveSegment(c, dt, player, 9 + i * dt, [c])
  assert.ok(c.turn.committed && c.speed > 20)
})

test('traffic follows the bend on William Street without cutting the corner or teleporting', () => {
  const approach = roads.find(
    (r) => r.name === 'William St' && r.x === 6836 && r.y === 37747,
  )
  const exit = approach.end.links.find((r) => r !== approach)
  const c = car(approach, 1, 25)
  let changes = 0
  for (let i = 0; i < 200 && c.segment === approach; i++) {
    const { x, y, a } = c
    driveSegment(c, dt, player, i * dt, [c])
    const da = Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a)))
    assert.ok(da < 0.04)
    if (da > 0.0001) changes++
    assert.ok(Math.hypot(c.x - x, c.y - y) < 1.4)
    assert.ok(!wallContact(c, 10, 22))
    assert.ok(Math.min(gap(c, approach), gap(c, exit)) < 27)
  }
  assert.equal(c.segment.id, exit.id)
  assert.ok(changes > 40)
  assert.ok(Math.abs(gap(c, exit) - 18) < 0.01)
})

test('adjacent carriageways on FDR Drive keep opposing traffic separated', () => {
  const r = roads.find((r) => r.x === 7751 && r.y === 39123)
  const q = roads.find((r) => r.x === 7884 && r.y === 38888)
  const cars = [car(r, 1, 580), car(q, -1, 520)]
  let closest = Infinity
  for (let i = 0; i < 130; i++) {
    for (const c of cars) driveSegment(c, dt, player, i * dt, cars)
    closest = Math.min(
      closest,
      Math.hypot(cars[0].x - cars[1].x, cars[0].y - cars[1].y),
    )
  }
  assert.ok(closest > 21 && closest < 32)
})

test('a short connector through a staggered crossing stays reserved until the car clears it', () => {
  const approach = roads.find(
    (r) => r.name === 'Exchange Pl' && r.x === 5636 && r.y === 37432,
  )
  const incoming = approach.start.links.find((r) => r !== approach)
  const d = incoming.end === approach.start ? 1 : -1
  const lead = car(incoming, d, d > 0 ? incoming.len - 106 : 106)
  const broadway = approach.end.links.find(
    (r) => r.name === 'Broadway' && r.y === 38081,
  )
  const light = signalAt(broadway, 1)
  const waiting = car(broadway, 1, light.bar - 26)
  waiting.speed = 0
  let linked = false
  for (let i = 0; i < 320; i++) {
    driveSegment(lead, dt, player, 3 + i * dt, [lead])
    if (lead.segment === approach) {
      linked = true
      driveSegment(waiting, dt, player, 3 + i * dt, [lead, waiting])
      assert.equal(waiting.speed, 0)
    } else if (linked) break
  }
  assert.ok(linked)
  assert.notEqual(lead.segment.id, approach.id)
})

test('opposing through traffic shares a green at Wall and Hanover', () => {
  const light = signalAt(wall, 1)
  const a = car(wall, 1, light.bar - 26, 0.99)
  const b = car(east, -1, signalAt(east, -1).bar + 26, 0)
  a.speed = b.speed = 0
  const start = (32 - light.offset) % 16
  let passing = false
  for (let i = 0; i < 245; i++) {
    for (const c of [a, b]) driveSegment(c, dt, player, start + i * dt, [a, b])
    if (a.turn?.distance > 0 && b.turn?.distance > 0) passing = true
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 32)
  }
  assert.ok(passing)
  assert.equal(a.segment.id, east.id)
  assert.equal(b.segment.id, wall.id)
})

test('an unprotected left waits for oncoming traffic in either update order', () => {
  for (const reverse of [false, true]) {
    const light = signalAt(wall, 1)
    const through = car(wall, 1, light.bar - 95, 0.99)
    const left = car(east, -1, signalAt(east, -1).bar + 26, 0.99)
    left.speed = 0
    const cars = reverse ? [through, left] : [left, through]
    const start = (32 - light.offset) % 16
    let passed = false
    for (let i = 0; i < 720; i++) {
      for (const c of cars) driveSegment(c, dt, player, start + i * dt, cars)
      if (through.segment === east) passed = true
      if (!passed) assert.equal(left.speed, 0)
      if (left.segment === hanover) break
      assert.ok(Math.hypot(left.x - through.x, left.y - through.y) > 32)
    }
    assert.ok(passed)
    assert.equal(left.segment.id, hanover.id)
  }
})

test('Cleveland Place gets its own green at the five-way Spring and Lafayette crossing', () => {
  const node = roads.find((r) => r.x === 6956 && r.y === 26235).start
  const arms = node.links.map((r) => ({
    name: r.name,
    signal: signalAt(r, r.start === node ? -1 : 1),
  }))
  assert.equal(arms.length, 5)
  const served = new Set()
  for (let n = 0; n < 240; n++) {
    const green = arms.filter((o) => !isRed(o.signal, n / 10))
    assert.ok(new Set(green.map((o) => o.name)).size <= 1)
    for (const arm of green) served.add(arm)
  }
  assert.equal(served.size, 5)
})
test('a parked car across the exit makes a turning driver stop, then pick a free lane', () => {
  const signal = signalAt(wall, 1)
  const c = car(wall, 1, signal.bar - 60)
  const parked = [along(hanover, 80, 18)]
  for (let i = 0; i < 150; i++)
    driveSegment(c, dt, player, 7 + i * dt, [c], parked)
  assert.equal(c.speed, 0)
  assert.equal(c.turn.next.id, hanover.id)
  assert.ok(!c.turn.committed)
  for (let i = 150; i < 510; i++)
    driveSegment(c, dt, player, 7 + i * dt, [c], parked)
  assert.equal(c.segment.id, east.id)
})
test('amber slows approaching drivers on Wall Street but lets close vehicles clear the crossing', () => {
  const light = signalAt(wall, 1)
  const start = ((32 - light.offset) % 16) + 5.25
  assert.equal(phaseAt(light, start - 0.1), 'green')
  assert.equal(phaseAt(light, start), 'amber')
  assert.equal(phaseAt(light, start + 1.3), 'red')
  const stop = light.bar - 26
  const approaching = car(wall, 1, stop - 60, 0.99)
  approaching.speed = 110
  const closing = car(wall, 1, stop - 10, 0.99)
  driveSegment(approaching, dt, player, start, [approaching])
  assert.ok(approaching.braking && approaching.speed < 110)
  for (let i = 1; i < 230; i++) {
    driveSegment(approaching, dt, player, start + i * dt, [approaching])
    driveSegment(closing, dt, player, start + i * dt, [closing])
    assert.ok(approaching.s <= stop + 0.001)
  }
  assert.equal(approaching.speed, 0)
  assert.ok(!approaching.turn.committed)
  assert.ok(closing.segment === east || closing.turn.committed)
})

test('Wall Street holds cross traffic for a siren and clears committed turns', () => {
  const light = signalAt(wall, 1)
  const green = light.cycle - light.offset
  const stop = light.bar - 26
  const ambulance = {
    x: wall.end.x - 165 * hanover.dx,
    y: wall.end.y - 165 * hanover.dy,
    a: hanover.a,
    speed: 115,
    beacon: true,
  }
  for (const controlled of [true, false]) {
    const c = car(wall, 1, stop - 75, 0)
    const step = () =>
      driveSegment(
        c,
        dt,
        controlled ? ambulance : player,
        green,
        [c],
        [],
        controlled ? [] : [ambulance],
      )
    ambulance.beacon = true
    for (let i = 0; i < 190; i++) step()
    assert.ok(c.braking && c.speed === 0)
    assert.ok(Math.abs(c.s - stop) < 0.001)
    ambulance.beacon = false
    for (let i = 0; i < 40; i++) step()
    assert.ok(c.turn.committed)
    ambulance.beacon = true
    for (let i = 0; i < 250 && c.segment === wall; i++) step()
    assert.notEqual(c.segment, wall)
  }
})

test('downtown signal approaches hold a red and clear the crossing on the next cycle', () => {
  let checked = 0,
    left = 0,
    right = 0
  for (const r of roads) {
    if (r.y < 25500 || r.x > 11700) continue
    for (const d of [-1, 1]) {
      const light = signalAt(r, d)
      if (!light) continue
      const stop = light.bar - 26 * d
      const start = stop - 65 * d
      if (start < 0 || start > r.len) continue
      // Spread turn selections across the approaches, keeping the audit repeatable.
      const c = car(r, d, start, (++checked * 0.61803398875) % 1)
      c.speed = 71
      c.pace = 100
      const tick = (t) =>
        driveSegment(c, dt, player, light.cycle - light.offset + t, [c])
      for (let i = 0; i < 195; i++) tick(7.5 + i * dt)
      const label = r.name + ' / ' + r.id
      assert.ok(
        Math.abs(c.s - stop) < 0.02 && c.speed === 0 && c.segment === r,
        label,
      )
      if (c.indicator < 0) left++
      if (c.indicator > 0) right++
      for (let i = 0; i < 1100 && c.segment === r; i++) tick(i * dt)
      assert.ok(c.segment !== r, label)
    }
  }
  assert.ok(checked > 1500 && left > 300 && right > 300)
})

test('a queue on Little West Street brakes traffic around the bend from 3 Place', () => {
  const approach = roads[4393],
    exit = roads[4091]
  assert.equal(approach.name, '3 Pl')
  const lead = car(exit, -1, exit.len - 62)
  lead.speed = 0
  const follower = car(approach, 1, approach.len - 134)
  follower.pace = follower.speed = 120
  let peakBrake = 0
  for (let n = 0; n < 340; n++) {
    const previous = follower.speed
    driveSegment(follower, dt, player, n * dt, [lead, follower])
    peakBrake = Math.max(peakBrake, (previous - follower.speed) / dt)
    assert.ok(Math.hypot(follower.x - lead.x, follower.y - lead.y) > 46)
  }
  assert.equal(follower.speed, 0)
  assert.ok(peakBrake < 150, 'unexpected emergency stop at ' + peakBrake)
  for (let i = 0; i < 180; i++)
    driveSegment(follower, dt, player, 5 + i * dt, [follower])
  assert.equal(follower.segment.id, exit.id)
  assert.ok(follower.speed > 60)
})

test('a left turn on green waits for an approaching emergency vehicle from the opposite direction', () => {
  const light = signalAt(east, -1)
  const left = car(east, -1, light.bar + 26, 0.99)
  left.speed = 0
  const engine = {
    ...along(wall, wall.len - 155, 18),
    speed: 125,
    beacon: true,
  }
  for (let i = 0; i < 60; i++)
    driveSegment(
      left,
      dt,
      player,
      light.cycle - light.offset + i * dt,
      [left],
      [],
      [engine],
    )
  assert.equal(left.turn.indicator, -1)
  assert.equal(left.speed, 0)
  engine.beacon = false
  for (let i = 0; i < 50; i++)
    driveSegment(
      left,
      dt,
      player,
      light.cycle - light.offset + 1 + i * dt,
      [left],
      [],
      [engine],
    )
  assert.ok(left.turn.committed)
})
test('a parked car beyond a bend is visible before a straight line would reach it', () => {
  const approach = roads[4393],
    exit = roads[4091]
  const obstacle = along(exit, exit.len - 62, -18)
  const follower = car(approach, 1, approach.len - 134)
  follower.pace = follower.speed = 120
  let peak = 0
  for (let n = 0; n < 340; n++) {
    const previous = follower.speed
    driveSegment(follower, dt, player, n * dt, [follower], [obstacle])
    peak = Math.max(peak, (previous - follower.speed) / dt)
    assert.ok(Math.hypot(follower.x - obstacle.x, follower.y - obstacle.y) > 46)
  }
  assert.equal(follower.speed, 0)
  assert.ok(peak < 150, 'emergency braking ' + peak)
})

test('tight connectors at Peter Minuit Place and Park Row limit rotation through the turn', () => {
  for (const [id, exit] of [
    [6331, 2611],
    [7359, 7388],
  ]) {
    const road = roads[id],
      c = car(road, -1, road.len)
    c.speed = 80
    for (let n = 0; n < 650 && c.segment === road; n++) {
      const a = c.a
      driveSegment(c, dt, player, n * dt, [c])
      assert.ok(
        Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a))) < 0.05,
      )
      assert.ok(!wallContact(c, 10, 22))
    }
    assert.equal(c.segment, roads[exit])
  }
})

test('braking begins before a turn into a short connector, without a sudden speed cut', () => {
  for (const [id, link, exit, roll] of [
    [7347, 7359, 7388, 0],
    [3579, 6331, 2611, 0.4],
  ]) {
    const r = roads[id]
    const c = car(r, -1, r.len, roll)
    c.speed = 80
    c.pace = 120
    let crossed = false
    for (let n = 0; n < 2400 && c.segment.id !== exit; n++) {
      const { speed, a } = c
      driveSegment(c, dt, player, n * dt, [c])
      if (c.segment.id === link) crossed = true
      assert.ok((speed - c.speed) / dt <= 145.01)
      assert.ok(
        Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a))) < 0.05,
      )
    }
    assert.ok(crossed)
    assert.equal(c.segment.id, exit)
  }
})

test('a Wall Street queue follows the same green through Hanover without a second full stop', () => {
  const light = signalAt(wall, 1)
  for (const roll of [0, 0.99])
    for (const reverse of [false, true]) {
      const lead = car(wall, 1, light.bar - 26, roll)
      const rear = car(wall, 1, light.bar - 81, roll)
      lead.speed = rear.speed = 0
      const cars = reverse ? [rear, lead] : [lead, rear]
      let together = false
      for (let i = 0; i < 400 && rear.segment === wall; i++) {
        for (const c of cars)
          driveSegment(c, dt, player, light.cycle - light.offset + i * dt, cars)
        if (lead.segment === wall && rear.turn?.committed) together = true
        if (i > 100) assert.ok(rear.speed > 18)
        assert.ok(Math.hypot(lead.x - rear.x, lead.y - rear.y) > 45)
      }
      assert.ok(together)
      assert.equal(rear.segment.id, (roll ? east : hanover).id)
    }
})
test('a green turn reserves room for the entire queue before admitting the second car', () => {
  const light = signalAt(wall, 1)
  const lead = car(wall, 1, light.bar - 26),
    rear = car(wall, 1, light.bar - 81)
  lead.speed = rear.speed = 0
  const tail = car(hanover, 1, 150)
  tail.speed = 0
  for (let i = 0; i < 240; i++)
    for (const c of [lead, rear])
      driveSegment(c, dt, player, light.cycle - light.offset + i * dt, [
        lead,
        rear,
        tail,
      ])
  assert.ok(lead.segment === hanover || lead.turn.committed)
  assert.ok(!rear.turn.committed && rear.braking)
  assert.ok(Math.abs(rear.s - (light.bar - 26)) < 0.1)
})

test('a breakdown in the middle of the Hanover left turn holds the queue at the line until cleared', () => {
  const light = signalAt(east, -1)
  const stop = light.bar + 26
  const c = car(east, -1, stop + 46, 0.99)
  // Across the arc, outside both the incoming and outgoing lane strips.
  const wreck = { x: 7034, y: 37053, a: Math.PI, parked: true, damage: 100 }
  const start = light.cycle - light.offset
  for (let i = 0; i < 145; i++)
    driveSegment(c, dt, player, start + i * dt, [c], [wreck])
  assert.equal(c.speed, 0)
  assert.ok(c.braking && !c.turn.committed)
  assert.ok(Math.abs(c.s - stop) < 0.01)
  for (let i = 145; i < 490 && c.segment === east; i++)
    driveSegment(c, dt, player, start + i * dt, [c])
  assert.equal(c.segment.id, hanover.id)
})

test('a left turn at York and Gold can replan after losing nearly a full green', () => {
  const york = roads[2720],
    opposite = roads[5694]
  const light = signalAt(york, 1)
  const left = car(york, 1, light.bar - 26, 0.3)
  left.speed = 0
  const opposing = car(opposite, -1, signalAt(opposite, -1).bar + 26, 0.5)
  opposing.speed = 0
  const time = light.cycle - light.offset
  for (let i = 0; i < 435; i++) {
    driveSegment(left, dt, player, time + i * dt, [left, opposing])
    if (i < 420) {
      assert.equal(left.speed, 0)
      assert.equal(left.turn.next.id, 4229)
    }
  }
  assert.notEqual(left.turn.next.id, 4229)
  assert.equal(left.turn.next, opposite)
})

test('traffic accelerates out of the tight apex from Peter Minuit Place onto South Street', () => {
  const road = roads[6331],
    c = car(road, -1, road.len)
  c.speed = 30
  let slow = Infinity,
    frames = 0
  for (let n = 0; n < 450 && c.segment === road; n++) {
    const prev = c.speed
    driveSegment(c, dt, player, n * dt, [c])
    assert.ok(
      c.speed - prev <= 63 * dt + 1e-6 && prev - c.speed <= 145 * dt + 1e-6,
    )
    if (c.turn?.distance > 0) {
      slow = Math.min(slow, c.speed)
      frames++
    }
  }
  assert.equal(c.segment.name, 'South St')
  assert.ok(slow < 10 && c.speed > 30)
  assert.ok(frames * dt < 1.6)
})

test('South Street and Peter Minuit Place track commanded speed through asymmetric turns', () => {
  for (const [id, d, roll, exit] of [
    [3647, 1, 0.99, 6955],
    [6331, -1, 0, 2611],
  ]) {
    const road = roads[id]
    const c = car(road, d, d === 1 ? 0 : road.len, roll)
    c.speed = 45
    let frames = 0
    for (let i = 0; i < 4200 && c.segment === road; i++) {
      const { x, y } = c
      driveSegment(c, dt, player, i * dt, [c])
      if (!(c.turn?.distance > 0)) continue
      const step = Math.hypot(c.x - x, c.y - y)
      assert.ok(Math.abs(step - c.speed * dt) <= 0.02 * c.speed * dt + 1e-6)
      frames++
    }
    assert.equal(c.segment.id, exit)
    assert.ok(frames > 50)
  }
})

test('one frame of progress carries from a short connector into its next bend', () => {
  // At highway speed one tick can span the straight between these bends.
  for (const [id, s, next] of [
    [1783, 2.967, 1782],
    [4168, 5.076, 1123],
  ]) {
    const c = car(roads[id], -1, s)
    c.speed = 110
    c.pace = 125
    for (let i = 0; i < 3; i++) {
      const { x, y } = c
      driveSegment(c, dt, player, i * dt, [c])
      assert.equal(c.turn.next.id, next)
      assert.ok(Math.abs(Math.hypot(c.x - x, c.y - y) - c.speed * dt) < 0.01)
    }
  }
})

test('Wall Street yields to a crossing patrol from either player and moves when it passes', async () => {
  const { Duel, courses } = await import('../src/duo.js')
  for (const index of [0, 1]) {
    const m = new Duel(courses[0], 'roam', undefined, 'patrol')
    const [a, b] = m.drivers
    const light = signalAt(wall, 1)
    a.clock = light.cycle - light.offset
    const stop = light.bar - 26
    const c = car(wall, 1, stop - 75, 0.99)
    a.traffic = b.traffic = [c]
    const patrol = {
      x: wall.end.x - 165 * hanover.dx,
      y: wall.end.y - 165 * hanover.dy,
      a: hanover.a,
      speed: 115,
      style: 8,
    }
    m.drivers[index].police.push(patrol)
    for (let n = 0; n < 190; n++) a.trafficStep(dt, b)
    assert.ok(c.braking && c.speed === 0 && Math.abs(c.s - stop) < 0.001)
    assert.ok(!c.turn.committed)
    patrol.x = wall.end.x + 85 * hanover.dx
    patrol.y = wall.end.y + 85 * hanover.dy
    for (let n = 0; n < 45; n++) a.trafficStep(dt, b)
    assert.ok(c.turn.committed && c.speed > 20)
  }
})

test('shallow forks distinguish the continuing street from the side branch', () => {
  for (const [id, d, main, branch, signal] of [
    [113, 1, 5411, 7324, -1], // West Broadway to Hudson at Chambers
    [5929, 1, 6966, 6835, -1], // Park Row to Centre
    [6238, 1, 2610, 4292, -1], // South Street to Peter Minuit Place
    [1410, 1, 4129, 3524, 1], // Murray Street
  ]) {
    for (const [exit, expected] of [
      [main, 0],
      [branch, signal],
    ]) {
      const r = roads[id],
        c = car(r, d, r.len / 2)
      directTurn(c, roads[exit])
      assert.equal(
        c.turn.indicator,
        expected,
        r.name + ' to ' + roads[exit].name,
      )
      if (expected) assert.ok(!c.turn.through)
    }
  }
})
test('Hudson-bound left signals at Chambers, stops on red and yields to oncoming West Broadway traffic on green', () => {
  const r = roads[113],
    opposite = roads[5411],
    exit = roads[7324]
  const light = signalAt(r, 1),
    stop = light.bar - 26,
    green = light.cycle - light.offset
  const c = car(r, 1, stop - 72)
  directTurn(c, exit)
  for (let i = 0; i < 200; i++)
    driveSegment(c, dt, player, green + 8 + i * dt, [c])
  assert.ok(c.speed === 0 && Math.abs(c.s - stop) < 0.01)
  assert.equal(c.indicator, -1)
  const other = car(opposite, -1, 125)
  directTurn(other, r)
  assert.ok(!other.turn.light)
  const cars = [c, other]
  driveSegment(c, dt, player, green, cars)
  assert.ok(!c.turn.committed && !c.speed)
  for (let i = 0; i < 750 && c.segment === r; i++) {
    for (const actor of cars)
      driveSegment(actor, dt, player, green + i * dt, cars)
    if (other.segment === opposite) assert.equal(c.speed, 0)
  }
  assert.equal(other.segment, r)
  assert.equal(c.segment, exit)
})

function atBar(id, d, exit) {
  const r = roads[id]
  const c = car(r, d, signalAt(r, d).bar - 26 * d)
  c.speed = 0
  directTurn(c, roads[exit])
  return c
}

test('Drivers at Wall and Front share a green across the bend and into both right turns, regardless of update order', () => {
  for (const [first, second] of [
    [1211, 5225],
    [4948, 5225],
    [1211, 1254],
    [4948, 1254],
  ]) {
    for (const reverse of [false, true]) {
      const a = atBar(5225, 1, first),
        b = atBar(1211, -1, second)
      const light = a.turn.light
      const green = light.cycle - light.offset
      const cars = reverse ? [b, a] : [a, b]
      const tick = (time) => {
        for (const c of cars) driveSegment(c, dt, player, time, cars)
      }
      for (let i = 90; i > 0; i--) tick(green - i * dt)
      assert.ok(cars.every((c) => !c.turn.committed && !c.speed))
      let together = false
      const ta = a.turn,
        tb = b.turn
      for (let i = 0; i < 400; i++) {
        tick(green + i * dt)
        if (i === 0) assert.ok(ta.committed && tb.committed)
        if (a.turn === ta && b.turn === tb && ta.distance && tb.distance)
          together = true
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 32)
        if (a.turn !== ta && b.turn !== tb) break
      }
      assert.ok(together)
      assert.equal(a.segment.id, first)
      assert.equal(b.segment.id, second)
    }
  }
})

test('the tight right onto Worth waits for Lafayette traffic, then rechecks a change of route', () => {
  const turning = atBar(4141, 1, 3817),
    through = atBar(4382, -1, 4141)
  const light = turning.turn.light
  const green = 2 * light.cycle - light.offset
  const cars = [through, turning]
  for (const c of cars) driveSegment(c, dt, player, green, cars)
  assert.equal(through.turn.committed, true)
  assert.equal(turning.turn.indicator, 1)
  assert.equal(turning.turn.committed, false)
  directTurn(turning, roads[4382])
  driveSegment(turning, dt, player, green + dt, cars)
  assert.ok(turning.turn.committed)
})

test('same-lane merges and scheduled buses keep their exclusive turn reservation', () => {
  for (const merge of [true, false]) {
    const a = atBar(5225, 1, 4948),
      b = atBar(1211, -1, merge ? 4948 : 1254)
    if (!merge) a.servicePath = new Map([[a.segment, roads[4948]]])
    const green = a.turn.light.cycle - a.turn.light.offset
    for (const c of [a, b]) driveSegment(c, dt, player, green, [a, b])
    assert.ok(a.turn.committed && !b.turn.committed)
  }
})

test('a Wall Street queue splits toward Hanover and Wall on one green after the leading car clears the fork', () => {
  const light = signalAt(wall, 1)
  for (const reverse of [false, true]) {
    const lead = car(wall, 1, light.bar - 26, 0.99),
      rear = car(wall, 1, light.bar - 81, 0)
    lead.speed = rear.speed = 0
    const cars = reverse ? [rear, lead] : [lead, rear]
    let release
    for (let i = 0; i < 460 && rear.segment === wall; i++) {
      for (const c of cars)
        driveSegment(c, dt, player, light.cycle - light.offset + i * dt, cars)
      if (lead.segment === wall && rear.turn?.committed && !release)
        release = lead.turn.distance
      assert.ok(Math.hypot(lead.x - rear.x, lead.y - rear.y) > 48)
    }
    assert.ok(release > 50 && release < 120, 'lead progress ' + release)
    assert.equal(lead.segment.id, east.id)
    assert.equal(rear.segment.id, hanover.id)
  }
})

test('a Wall Street split still holds the second car at a red when the first clears', () => {
  const light = signalAt(wall, 1)
  const stop = light.bar - 26
  const lead = car(wall, 1, stop, 0.99),
    rear = car(wall, 1, stop - 55, 0)
  lead.speed = rear.speed = 0
  const cars = [lead, rear]
  const start = light.cycle - light.offset + 5.1
  for (let i = 0; i < 470; i++) {
    for (const c of cars) driveSegment(c, dt, player, start + i * dt, cars)
  }
  assert.equal(lead.segment.id, east.id)
  assert.equal(rear.segment.id, wall.id)
  assert.ok(!rear.turn.committed && rear.braking)
  assert.ok(Math.abs(rear.s - stop) < 0.01)
  assert.equal(rear.speed, 0)
  for (let i = 0; i < 370 && rear.segment === wall; i++)
    driveSegment(
      rear,
      dt,
      player,
      2 * light.cycle - light.offset + i * dt,
      cars,
    )
  assert.equal(rear.segment.id, hanover.id)
})
