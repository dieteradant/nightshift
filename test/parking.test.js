import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { driveSegment, stream, lane } from '../src/avenues.js'
import { sights, streetViews } from '../src/places.js'
import { along, roads } from '../src/island.js'
import { profile } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { phaseAt, signalAt } from '../src/signals.js'
import { driverPose, driverKey, abandonCurbCars } from '../src/curb-driver.js'
import { updateContacts } from '../src/walkers.js'
import { planParking } from '../src/parking.js'

const views = streetViews.filter((s) => s.parking)
const dt = 1 / 90
const save = (g) => JSON.parse(JSON.stringify(snapshot(g, null, profile())))
function call(id = 0) {
  const g = new Game(),
    spot = views[id]
  g.visitCity(spot)
  const cars = g.traffic.filter((c) => c.segment === spot.parking)
  assert.equal(cars.length, 4)
  return { g, cars, r: spot.parking }
}
function checkPose(c, distance) {
  const target = along(c.segment, c.s, distance * c.d)
  assert.ok(dist(target, c) < 0.001)
  assert.ok(c.d * Math.cos(c.a - c.segment.a) > 0.99999)
}

test('curb views signal and brake in, let the queue pass, then signal out and rejoin on both sides', () => {
  for (let i = 0; i < views.length; i++) {
    const { g, cars, r } = call(i)
    const [c, opposite, passer, follower] = cars
    assert.ok(opposite.parked)
    let arrived = false,
      passed = false,
      held = false,
      merged = false,
      left = false
    const destination = c.curb.s
    // Include the complete sidewalk walk, then follow the driver back into the lane.
    for (let j = 0; j < 1500; j++) {
      for (const car of cars) {
        const { x, y, a, speed } = car
        driveSegment(car, dt, g.p, j * dt, cars)
        assert.ok(Math.cos(car.a - a) > 0.999)
        const step = Math.hypot(car.x - x, car.y - y)
        // The last partial step lands exactly on the bay and sets speed to zero.
        if (car.parked) assert.ok(step <= speed * dt + 1e-6 && step < 0.03)
        else assert.ok(Math.abs(step - car.speed * dt) < 0.01)
      }
      if (c.curb && !c.parked) assert.equal(c.indicator, 1)
      if (c.parked) {
        assert.equal(c.s, destination)
        assert.equal(c.speed, 0)
        checkPose(c, r.w - 14)
        arrived = true
        if (follower.s > c.s) passed = true
      }
      if (
        opposite.parked &&
        opposite.curb.wait === 0 &&
        passer.s > opposite.s
      ) {
        held = true
        assert.equal(opposite.indicator, -1)
      }
      if (opposite.merge) {
        assert.ok(passer.s < opposite.s)
        left = true
      }
      if (c.merge) {
        assert.ok(arrived && passed)
        if (!merged) assert.equal(c.indicator, -1)
        merged = true
      }
      assert.ok(dist(c, follower) >= 23.99 && dist(opposite, passer) >= 23.99)
    }
    assert.ok(held && arrived && passed && merged && left)
    assert.ok(!c.curb && !c.merge && !opposite.curb && !opposite.merge)
    checkPose(c, 18)
  }
})

test('fast vehicles, waiting pedestrians and obstacles in the departure path keep the car parked', () => {
  const { g, cars, r } = call(1),
    c = cars[1]
  c.curb.wait = 0
  const { x, y, a } = c
  const car = (ahead, side, speed) => ({
    ...along(r, c.s - ahead, -side),
    a,
    speed,
  })
  for (const obstacle of [
    car(-117, 18, 125),
    car(72, 18, 0),
    { ...car(26, r.w - 16, 0), onFoot: true },
  ]) {
    driveSegment(c, dt, obstacle, 0, [c])
    assert.ok(c.parked)
    assert.deepEqual([c.x, c.y, c.a, c.speed], [x, y, a, 0])
  }
  driveSegment(c, dt, g.p, 1, [c], [], [car(-132, 18, 150)])
  assert.ok(c.parked)
  driveSegment(c, dt, g.p, 2, [c])
  assert.ok(c.merge && !c.parked && c.speed > 0)
})

test('a late obstruction in the parking space cancels the approach before steering', () => {
  const { g, cars, r } = call(1),
    c = cars[0]
  const obstacle = { ...along(r, c.curb.s, r.w - 14), parked: true, speed: 0 }
  driveSegment(c, dt, g.p, 0, [c], [obstacle])
  assert.ok(!c.curb && !c.parked)
  checkPose(c, 18)
})

test('a merged driver obeys the next red light before clearing it on green', () => {
  const { g, cars, r } = call(1),
    c = cars[1],
    light = signalAt(r, -1)
  c.curb.wait = 0
  const green = (light.cycle - (light.offset % light.cycle)) % light.cycle
  for (let i = 0; i < 720; i++) {
    const time = green + 7 + i * dt
    assert.equal(phaseAt(light, time), 'red')
    driveSegment(c, dt, g.p, time, [c])
    assert.ok(!c.turn?.committed)
  }
  assert.equal(c.speed, 0)
  assert.ok(Math.abs(c.s - light.bar - 26) < 0.01)
  for (let i = 0; i < 450 && c.segment === r; i++)
    driveSegment(c, dt, g.p, green + i * dt, [c])
  assert.notEqual(c.segment, r)
})

test('a real stream schedules civilian stops, keeps curb space exclusive and protects services and tight blocks', () => {
  const g = new Game()
  g.visitCity(sights.find((q) => q.name === 'Lower East Side'))
  stream(g)
  const active = g.traffic.filter((c) => c.curb)
  assert.ok(active.some((c) => c.parked) && active.some((c) => !c.parked))
  for (const c of active) {
    assert.ok(c.style < 8 && !c.crew && !c.deck && !c.servicePath)
    assert.ok(c.segment.w >= 55)
  }
  const r = views[0].parking
  const ordinary = {
    ...along(r, 161, 18),
    s: 161,
    d: 1,
    speed: 60,
    segment: r,
    style: 3,
  }
  const blocked = [
    { style: 8 },
    { servicePath: new Map() },
    { crew: 0 },
    { deck: true },
    { marked: true },
    { bypass: {} },
    { yielding: {} },
    { segment: roads[3934] },
  ].map((q) => ({ ...ordinary, ...q }))
  g.traffic = [...blocked, ordinary]
  planParking(g, g.traffic, g.traffic.length, lane)
  assert.ok(blocked.every((c) => !c.curb))
  assert.ok(ordinary.curb)
  const second = { ...ordinary, curb: undefined }
  planParking(g, [second], 1, lane)
  assert.ok(!second.curb)
})

test('a save during approach, dwell or departure resumes the same pose and does not duplicate a car taken from the curb', () => {
  const { g, cars } = call(1),
    c = cars[0]
  const inspect = () => {
    const h = recover(save(g)).game
    const other = h.traffic.find(
      (o) => o.segment === c.segment && o.style === c.style,
    )
    assert.equal(h.traffic.length, g.traffic.length)
    assert.deepEqual(other.curb, c.curb)
    assert.deepEqual(other.merge, c.merge)
    assert.equal(other.parked, c.parked)
    assert.equal(dist(other, c), 0)
    assert.equal(other.a, c.a)
    return h
  }
  for (let i = 0; i < 1500 && !c.merge; i++) {
    g.clock += dt
    driveSegment(c, dt, g.p, g.clock, [c])
    if (i === 260) {
      assert.ok(!c.parked && c.curb)
      inspect()
    }
    if (i === 395) {
      assert.ok(c.parked)
      const h = inspect(),
        target = h.targetCar
      assert.ok(target.parked && target.curb)
      h.useCar()
      assert.ok(
        !h.p.onFoot && !h.traffic.includes(target) && !h.reclaim && !h.heat,
      )
      assert.equal(recover(save(h)).game.traffic.length, g.traffic.length - 1)
    }
  }
  assert.ok(c.merge)
  inspect()
})
test('invalid parking stations, timers, headings and conflicting maneuvers are rejected', () => {
  const { g } = call()
  for (const corrupt of [
    (row) => (row[23][0] = 10),
    (row) => (row[23][1] = -1),
    (row) => (row[23][3].dir = 0),
    (row) => (row[23][3].length = 500),
    (row) => (row[23][3].duration = 1),
    (row) => (row[5] += 0.6),
    (row) => (row[6] = 100),
    (row) => (row[8] = 8),
    (row) => (row[22] = [0, 100, { start: row[2], side: 6, slope: 0 }]),
  ]) {
    const data = save(g)
    corrupt(data.world.street.find((row) => row[23]?.[2]))
    assert.throws(() => recover(data))
  }
})

test('the same driver opens the door, walks the block, returns and closes the door before merging', () => {
  for (let i = 0; i < views.length; i++) {
    const { g, cars } = call(i)
    for (const c of cars.slice(0, 2)) {
      if (c.parked) c.curb.wait = c.curb.trip.duration
      const tick = () => driveSegment(c, dt, g.p, (g.clock += dt), [c])
      for (let j = 0; j < 500 && !c.parked; j++) tick()
      assert.ok(c.parked && c.curb.trip)
      const origin = { x: c.x, y: c.y }
      let previous,
        walked = false,
        returned = false,
        opened = false,
        closed = false
      for (let j = 0; j < 1000 && c.parked; j++) {
        const { door, person } = driverPose(c)
        assert.equal(dist(c, origin), 0)
        if (door > 0.9 && !previous) opened = true
        if (person) {
          assert.ok(opened)
          assert.equal(c.indicator, 0)
          if (previous) {
            assert.equal(previous.id, person.id)
            assert.equal(previous.key, person.key)
            assert.ok(dist(previous, person) < 0.5)
            assert.ok(person.stride >= previous.stride)
          }
          if (dist(c, person) > 32) walked = true
          if (walked && dist(c, person) < 10 && door > 0.9) returned = true
          previous = person
        } else if (returned && door === 0) closed = true
        tick()
      }
      assert.ok(closed && c.merge && !driverPose(c))
    }
  }
})

test('a blocked return waits on the sidewalk and can resume after saving', () => {
  const { g, cars } = call()
  const c = cars[1]
  c.curb.wait = 2.4
  const p = driverPose(c, 1.8).person
  for (let i = 0; i < 300; i++) driveSegment(c, dt, p, (g.clock += dt), [c])
  assert.ok(c.parked && c.curb.wait > 1.8 && c.curb.wait < 2.4)
  const pose = driverPose(c)
  driveSegment(c, dt, p, (g.clock += dt), [c])
  assert.deepEqual(driverPose(c), pose)
  const data = save(g)
  const h = recover(data).game
  const other = h.traffic.find(
    (o) => o.segment === c.segment && o.style === c.style,
  )
  assert.deepEqual(driverPose(other), pose)
  for (let i = 0; i < 250 && other.parked; i++)
    driveSegment(other, dt, h.p, (h.clock += dt), [other])
  assert.ok(other.merge)
  // Older saves have a parking clock but no walk.
  for (const row of data.world.street) if (row[23]) row[23].length = 3
  assert.ok(recover(data).game)
})

test('taking the car during the walk leaves its owner in place and cancels departure', () => {
  const { g, cars } = call()
  const c = cars[0]
  for (let i = 0; i < 630; i++) driveSegment(c, dt, g.p, (g.clock += dt), [c])
  const o = driverPose(c).person
  assert.ok(dist(c, o) > 48)
  assert.equal(g.targetCar === c, true)
  g.useCar()
  assert.ok(!g.p.onFoot && !g.traffic.includes(c))
  const owners = g.encounters.drivers.filter((d) => d.curbOwner)
  assert.equal(owners.length, 1)
  assert.equal(owners[0].id, o.id)
  assert.equal(dist(owners[0], o), 0)
  const h = recover(save(g)).game
  assert.equal(h.encounters.drivers.filter((d) => d.curbOwner).length, 1)
  assert.ok(!h.traffic.some((v) => dist(v, c) < 1))
})

test('a driver hit on the sidewalk leaves an empty car at the curb', () => {
  const { g, cars } = call()
  const c = cars[1],
    o = driverPose(c).person
  const player = {
    x: o.x,
    y: o.y,
    a: Math.PI / 2,
    speed: 48,
    vx: 48,
    vy: 0,
    air: 0,
  }
  updateContacts(
    g.contacts,
    g.runners,
    player,
    g.clock,
    dt,
    g.crosswalks,
    null,
    g.traffic,
  )
  assert.ok(g.contacts.has(driverKey(c)))
  abandonCurbCars(g)
  assert.ok(!g.traffic.includes(c))
  assert.equal(dist(g.parked[0], c), 0)
  assert.equal(g.parked[0].style, c.style)
  assert.ok(!g.parked[0].curb)
  assert.ok(recover(save(g)).game)
})
