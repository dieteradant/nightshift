import { scrapPlots } from './island.js'
import { sameLevel, clearance } from './access.js'
import { quote, settleScrap } from './salvage.js'
import { models, recyclable } from './models.js'
import { loadPower, powers } from './powers.js'
import { supplies } from './recovery.js'

export const crushedAt = 3.45,
  readyAt = 6
const parts = ['armor', 'guard', 'rush', 'jump', 'kit', 'life', 'guard', 'rush']
export const partFor = (style) => parts[style]
export const newPresses = () =>
  scrapPlots.map(() => ({ stock: true, job: null }))
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
const available = (g) =>
  !g.match &&
  !g.contract &&
  !g.heat &&
  !g.getaway &&
  !g.rescue &&
  !g.taxi &&
  !g.shuttle &&
  !g.ferry &&
  !g.boostRun &&
  !g.hitched &&
  !g.towed &&
  !g.fight &&
  !g.clash &&
  !g.dispute &&
  !g.encounters.active &&
  !g.p.deck &&
  !g.p.boat &&
  !g.p.bridge &&
  !g.p.blaze &&
  !g.p.air &&
  !g.room &&
  g.vitals.health &&
  g.clock >= g.resetUntil
const eligible = (c) =>
  c &&
  recyclable(c) &&
  c.crew == null &&
  c.precinct == null &&
  !c.banked &&
  !c.deck &&
  !c.bridge &&
  c.cargoId == null
export function onPad(plot, car) {
  const q = plot.local(car)
  return Math.abs(q.x) <= 21 && Math.abs(q.y) <= 24
}
function padCar(g, plot) {
  const list = g.parked.filter((c) => distance(c, plot) < 65 && onPad(plot, c))
  return list.length === 1 ? list[0] : null
}
export function localPlot(p) {
  return scrapPlots.find(
    (q) =>
      Math.abs(p.x - q.x) < 219 &&
      Math.abs(p.y - q.y) < 219 &&
      distance(q, p) < 177,
  )
}
function occupied(g, q, allowPlayer = false) {
  const blocks = (c) =>
    sameLevel(q, c) && distance(q, c) < 80 && clearance(q.x, q.y, c) < 24
  return (
    (!allowPlayer && !g.p.onFoot && blocks(g.p)) ||
    [g.parked, g.traffic, g.responders].some((list) => list.some(blocks))
  )
}
// Map entry brings a street car through the gate. If the driver arrives
// without one, the yard has a single damaged trade-in per shift.
export function visitPress(g, id) {
  const plot = scrapPlots[id]
  if (!plot || !available(g) || g.exiting) {
    g.onEvent('button', 'Finish your current activity first')
    return false
  }
  const bay = g.presses[id]
  const drive = !g.p.onFoot && eligible(g.p) && g.p.damage < 100 && !bay.job
  const entry = drive
    ? plot.point(0, 93)
    : [
        plot.point(-25, 0),
        plot.point(26, 0),
        plot.point(0, 62),
        plot.point(62, 58),
      ].find((q) => !occupied(g, q))
  if (!entry || occupied(g, entry, drive)) {
    g.onEvent('button', 'Yard entrance blocked')
    return false
  }
  g.visitCity({
    ...entry,
    name: plot.name,
    ...(drive ? {} : { kind: 'scrap' }),
  })
  if (distance(g.p, entry) > 1 || g.p.onFoot === drive) return false
  g.scout = null
  if (!drive && bay.stock && !bay.job && !occupied(g, plot)) {
    g.parked.push({
      ...plot.point(0, 0),
      style: plot.style,
      damage: 65,
      parked: true,
      speed: 0,
    })
    bay.stock = false
  }
  return true
}
function reward(g, style) {
  const type = parts[style],
    s = supplies[type]
  const full = powers[type]
    ? !!g.power
    : g.vitals[s.stat] >= (s.stat === 'lives' ? 5 : 100)
  return { type, s, full }
}
export function pressStatus(g) {
  const plot = localPlot(g.p)
  if (!plot || !available(g) || g.findBay || g.vitals.track || g.scout != null)
    return
  const bay = g.presses[plot.id],
    job = bay.job,
    p = g.p
  if (job) {
    const age = g.clock - job.at,
      bonus = reward(g, job.style)
    const ready = age >= readyAt
    const near = ready && p.onFoot && distance(p, plot.bin) < 31
    const action = near
      ? bonus.full
        ? 'Sell part · $80'
        : 'Collect ' + bonus.s.name
      : null
    return { plot, job, bonus, age, ready, action }
  }
  const car = p.onFoot ? padCar(g, plot) : p
  const aligned = car && onPad(plot, car)
  const deal = eligible(car) && quote(g, car)
  const near = aligned && deal && p.onFoot && distance(p, plot) < 75
  const action = near ? 'Recycle · $' + deal.pay : null
  return { plot, car, deal, aligned, action }
}
export function usePress(g) {
  const info = pressStatus(g)
  if (!info?.action) return false
  const { plot, car, job, bonus } = info
  const bay = g.presses[plot.id]
  if (job) {
    const { type, s, full } = bonus
    if (full) g.money += 80
    else if (powers[type]) loadPower(g, type)
    else
      g.vitals[s.stat] = Math.min(
        s.stat === 'lives' ? 5 : 100,
        g.vitals[s.stat] + s.amount,
      )
    bay.job = null
    g.onEvent('pickup', full ? 'Spare part sold · +$80' : s.name + ' collected')
  } else {
    const { x, y } = plot.local(car)
    bay.job = {
      x,
      y,
      a: car.a - plot.a,
      style: car.style,
      finish: car.finish || 0,
      damage: car.damage || 0,
      at: g.clock,
      paid: false,
    }
    g.parked.splice(g.parked.indexOf(car), 1)
    g.onEvent('door', 'Crane started · ' + models[car.style].name)
  }
  g.playing = true
  return true
}
export function tickPresses(g) {
  if (g.contract || g.match) return
  for (const { job } of g.presses) {
    if (!job || job.paid || g.clock - job.at < crushedAt) continue
    job.paid = true
    const deal = quote(g, job)
    settleScrap(g, job.style, deal)
    if (deal.unlock)
      g.onEvent(
        'checkpoint',
        '+$' + deal.pay + ' · ' + models[deal.unlock.style].name + ' unlocked',
      )
  }
}
export function restorePresses(g, data, check) {
  if (data.presses == null) return
  check(
    !data.run &&
      Array.isArray(data.presses) &&
      data.presses.length === scrapPlots.length,
  )
  g.presses = data.presses.map((bay) => {
    check(bay && typeof bay.stock === 'boolean')
    const job = bay.job
    if (job == null) return { stock: bay.stock, job: null }
    const { x, y, a, style, damage, finish, at, paid } = job
    check(
      [x, y, a, at].every(Number.isFinite) &&
        Math.abs(x) <= 21 &&
        Math.abs(y) <= 24 &&
        at >= 0 &&
        at <= g.clock &&
        paid === g.clock - at >= crushedAt &&
        Number.isInteger(style) &&
        !!parts[style] &&
        Number.isInteger(damage) &&
        damage >= 0 &&
        damage <= 100 &&
        Number.isInteger(finish) &&
        finish >= 0 &&
        finish <= 6,
    )
    return {
      stock: bay.stock,
      job: { x, y, a, style, damage, finish, at, paid },
    }
  })
}
