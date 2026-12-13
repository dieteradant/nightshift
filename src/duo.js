import { canSignal } from './medic.js'
import { honk } from './reclaim.js'
import { beginPursuits, patrolTick, reportImpact } from './duo-patrol.js'
import {
  actions,
  shareSeat,
  releaseSeat,
  scoreGate,
  startStreet,
  streetGoal,
  streetDrive,
  resetStreet,
} from './duo-street.js'
import { moveDrivers } from './encounters.js'
import { Game, constrain, dist } from './game.js'
import { districts } from './turf.js'
import { sameLevel, nearbyCar } from './access.js'
import { suspension } from './terrain.js'
import { stream } from './avenues.js'
import { updateContacts } from './walkers.js'
import { moveVisitors } from './park-life.js'

export const courses = [2, 4, 3, 5, 0, 1].map((i) => districts[i])
export const colors = ['#58ffda', '#ffbb49']
export const holdTime = 20
const idle = new Set()
function grid(course, index, step = 0) {
  const from = course.path[step],
    to = course.steps[step]
  const a = Math.atan2(to.x - from.x, from.y - to.y)
  const side = index ? -17 : 17
  return { x: from.x + side * Math.cos(a), y: from.y + side * Math.sin(a), a }
}

// Share the driving model and the city with solo play. Round impacts
// slow the car without invoking career damage or payouts.
class Driver extends Game {
  constructor(match, index, sharedCity) {
    super(sharedCity, match.patrols)
    this.match = match
    this.index = index
    this.relocate(grid(match.course, index), false)
    Object.assign(this.p, { finish: index ? 2 : 3, driverColor: colors[index] })
    this.contract = { job: { steps: match.course.steps }, step: 0 }
    this.freeze = 0
    this.score = 0
    this.taken = 0
    this.onEvent = match.sound
  }
  get targetCar() {
    return nearbyCar(this)
  }
  get goal() {
    const m = this.match
    if (m.street) return streetGoal(this)
    if (!m.cargo) return m.course.steps[this.score]
    if (!m.owner) return m.package
    if (m.owner !== this) return { ...m.owner.p, direct: true, moving: true }
  }
  strike(x, y, impact, traffic = false) {
    if (impact < 60 || this.invincible > 0) return
    if (this.match.patrols && traffic && impact > 98) this.alertPolice()
    this.invincible = 0.45
    this.shake = Math.min(8, impact / 50)
    this.onEvent('hit')
  }
  drive(dt, keys) {
    this.clock += dt
    this.freeze = Math.max(0, this.freeze - dt)
    this.shake = Math.max(0, this.shake - 26 * dt)
    this.invincible -= dt
    if (this.match.street) streetDrive(this, dt, this.freeze ? idle : keys)
    else {
      this.move(dt, this.freeze ? idle : keys)
      if (suspension(this.p, dt)) this.shake = 3.8
    }
    this.tracks = this.tracks.filter((t) => this.clock - t.t < 6)
  }
}

function separate(p, x, y) {
  const prev = { x: p.x, y: p.y, deck: p.deck }
  p.x += x
  p.y += y
  if (!constrain(p)) Object.assign(p, prev)
}
// Contact uses the same paired discs as traffic, with equal mass and
// a normal impulse. A glancing scrape preserves tangential speed.
function contact(a, b) {
  const p = a.p,
    q = b.p
  if (
    p.onFoot ||
    q.onFoot ||
    dist(p, q) > 45 ||
    !sameLevel(p, q) ||
    Math.abs(p.air - q.air) > 12
  )
    return false
  let nearest = 22,
    x,
    y
  for (const i of [-11, 11])
    for (const j of [-11, 11]) {
      const dx = p.x + i * Math.sin(p.a) - q.x - j * Math.sin(q.a)
      const dy = p.y - i * Math.cos(p.a) - q.y + j * Math.cos(q.a)
      const d = Math.hypot(dx, dy)
      if (d < nearest) {
        nearest = d
        x = dx
        y = dy
      }
    }
  if (nearest === 22) return false
  const nx = nearest ? x / nearest : 1,
    ny = nearest ? y / nearest : 0
  const shift = (22 - nearest) * 0.5
  separate(p, nx * shift, ny * shift)
  separate(q, -nx * shift, -ny * shift)
  const speed = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
  if (speed > 0) {
    for (const g of [a, b]) {
      const impulse = (g === a ? 0.65 : -0.65) * speed
      g.p.vx += impulse * nx
      g.p.vy += impulse * ny
      g.p.speed = Math.hypot(g.p.vx, g.p.vy)
      g.strike(g.p.x, g.p.y, speed)
    }
  }
  return true
}
export class Duel {
  constructor(
    course = courses[0],
    mode = 'race',
    sound = () => {},
    response = 'off',
  ) {
    this.course = course
    this.cargo = mode === true || mode === 'cargo'
    this.relay = mode === 'relay'
    this.roam = mode === 'roam'
    this.street = this.relay || this.roam
    this.stars = this.roam && [2, 4, 6].includes(response) ? response : 0
    this.patrols = this.roam && (response === 'patrol' || !!this.stars)
    this.sound = sound
    this.package = { ...course.steps[0], radius: 48 }
    const a = new Driver(this, 0),
      b = new Driver(this, 1, a)
    this.drivers = [a, b]
    a.rival = b.p
    b.rival = a.p
    if (this.street) startStreet(this, courses.indexOf(course), !!this.stars)
    a.traffic = a.traffic.filter((c) => {
      if (
        (!this.stars ||
          c.style !== 8 ||
          (dist(c, a.p) > 560 && dist(c, b.p) > 560)) &&
        dist(c, a.p) > 105 &&
        dist(c, b.p) > 105 &&
        !a.parked.some((q) => dist(c, q) < 66)
      )
        return true
      if (c.lane) c.lane.splice(c.lane.indexOf(c), 1)
      return false
    })
    stream(a, b)
    if (this.patrols) beginPursuits(this)
    this.countdown = this.roam && !this.stars ? 0 : 3
    this.duration = this.roam && !this.stars ? Infinity : this.relay ? 150 : 90
    this.seconds = this.duration
    this.elapsed = 0
    this.owner = null
    this.lock = 0
    this.ready = true
    this.result = null
  }
  use(index) {
    if (this.street && !this.result && !this.drivers[index].freeze)
      this.drivers[index].action = true
  }
  signal(index) {
    const g = this.drivers[index]
    if (
      this.result ||
      this.countdown ||
      g.freeze ||
      g === this.passenger ||
      g.p.onFoot
    )
      return false
    if (!canSignal(g.p)) return honk(g)
    g.p.beacon = !g.p.beacon
    g.notice = g.p.beacon ? 'Siren on' : 'Siren off'
    g.until = g.clock + 1.25
    this.sound('button')
    return true
  }
  reset(index) {
    const g = this.drivers[index]
    if (this.result || this.countdown || g.freeze) return
    if (this.stars || g.heat) {
      g.notice = this.stars
        ? 'No reset during a getaway'
        : 'Lose the police first'
      g.until = g.clock + 1.6
      return
    }
    if (this.owner === g) this.owner = null
    g.action = false
    if (this.street) {
      if (!resetStreet(g)) return
    } else g.relocate(grid(this.course, index, this.cargo ? 0 : g.score), false)
    g.freeze = 1.5
    this.drivers[0].nextStream = 0
    this.sound('door')
  }
  step(dt, inputs) {
    if (this.result) return
    if (this.countdown) {
      const n = Math.ceil(this.countdown)
      this.countdown = Math.max(0, this.countdown - dt)
      if (this.countdown < 1e-8) this.countdown = 0
      if (n !== Math.ceil(this.countdown))
        this.sound(this.countdown ? 'button' : 'service')
      return
    }
    const [a, b] = this.drivers
    this.seconds = Math.max(0, this.seconds - dt)
    this.elapsed += dt
    if (this.street) actions(this)
    for (const g of this.drivers) {
      g.drive(dt, inputs[g.index])
      if (this.passenger === g) continue
      const hits = updateContacts(
        g.contacts,
        g.runners,
        g.p,
        g.clock,
        g === a || this.passenger === a ? dt : 0,
        g.crosswalks,
      )
      if (hits) reportImpact(g)
    }
    if (this.street && a.encounters.drivers.length)
      moveDrivers(a, dt, constrain, b.p)
    shareSeat(this)
    moveVisitors(a.visitors, a.p, dt, b.p)
    stream(a, b)
    if (this.passenger) {
      this.drivers[1 - this.passenger.index].trafficStep(dt)
      shareSeat(this)
      releaseSeat(this)
      return patrolTick(this, dt)
    }
    a.trafficStep(dt, b)
    const touching = contact(a, b)
    if (this.roam) return patrolTick(this, dt)
    if (this.cargo) this.possession(dt, touching)
    else if (!this.relay)
      for (const g of this.drivers) {
        if (
          !g.freeze &&
          sameLevel(g.p, g.goal) &&
          dist(g.p, g.goal) <= g.goal.radius
        ) {
          scoreGate(g)
        }
      }
    const limit = this.cargo ? holdTime : this.course.steps.length
    if (Math.max(a.score, b.score) >= limit || !this.seconds) {
      const gap = a.score - b.score
      this.result = { winner: Math.abs(gap) < 1e-7 ? null : gap > 0 ? 0 : 1 }
      this.sound('delivery')
    }
  }
  possession(dt, touching) {
    const [a, b] = this.drivers
    this.lock = Math.max(0, this.lock - dt)
    if (!touching && dist(a.p, b.p) > 50) this.ready = true
    if (!this.owner) {
      const eligible = this.drivers.filter(
        (g) =>
          !g.freeze &&
          sameLevel(g.p, this.package) &&
          dist(g.p, this.package) <= this.package.radius,
      )
      if (!eligible.length) return
      // An exact tie leaves the parcel neutral until one driver pulls ahead.
      const lead = dist(a.p, this.package) - dist(b.p, this.package)
      if (eligible.length === 2 && Math.abs(lead) < 1e-6) return
      this.claim(eligible.length === 1 ? eligible[0] : lead < 0 ? a : b)
    } else if (touching && this.ready && !this.lock && !a.freeze && !b.freeze) {
      this.claim(this.owner === a ? b : a)
    }
    this.owner.score = Math.min(holdTime, this.owner.score + dt)
  }
  claim(g) {
    this.owner = g
    this.ready = false
    this.lock = 1.5
    this.sound('power')
  }
}
