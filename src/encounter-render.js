import { drawOwner } from './curb-render.js'
import { officer } from './patrol-render.js'
import { holdSeconds } from './street-response.js'
import { extractions, pullTime } from './extraction.js'
import { carCalls } from './car-calls.js'
import { scenes } from './encounters.js'
import { box, glow, line, TAU } from './city.js'

const orange = '#ff8764',
  mint = '#55ffda'
function marker(g, q, time, color, label, r = 17) {
  const y = -r - 16 + 2 * Math.sin(time * 5)
  g.save()
  g.translate(q.x, q.y)
  glow(g, 0, 0, r + 21, color, 0.37)
  g.beginPath()
  g.arc(0, 0, r, 0, TAU)
  g.lineWidth = 1.6
  g.strokeStyle = color
  g.stroke()
  g.font = 'italic 800 12px "Barlow Condensed"'
  const w = g.measureText(label).width + 14
  box(g, -w / 2, y - 14, w, 18, '#07101eef', 4)
  g.fillStyle = color
  g.textAlign = 'center'
  g.fillText(label, 0, y - 1)
  line(g, -4, y + 3, 0, y + 7, color, 2)
  line(g, 0, y + 7, 4, y + 3, color, 2)
  g.restore()
}
function wallet(g, o, time) {
  g.save()
  g.translate(o.x, o.y)
  g.rotate(o.a)
  g.translate(8, 2 + Math.sin(time * 14) * 2)
  g.rotate(-0.2)
  box(g, -6, -5, 12, 10, '#142234', 2)
  box(g, -4, -7, 8, 6, '#adffcf', 1)
  box(g, -4, -4, 9, 8, '#e08936', 1.5)
  box(g, 1, -1, 5, 3, '#ffec9c', 1)
  g.restore()
}
function satchel(g, o) {
  g.save()
  g.translate(o.x, o.y)
  g.rotate(o.a)
  g.rotate(-0.27)
  line(g, -4, -4, 6, 5, '#402814', 2.4)
  box(g, 1, 1, 10, 8, '#241919', 2)
  box(g, 2, 2, 8, 6, '#ffb32a', 1)
  box(g, 2, 2, 8, 2, '#ffda71', 1)
  box(g, 5, 4, 2, 2, '#693619')
  g.restore()
}
function drawPerson(g, o, walkways, time, thief, carrying) {
  g.save()
  g.translate(o.x, o.y)
  g.rotate(o.a)
  const swing = thief ? Math.sin(o.stride * 0.29) * 4 : 0
  const jacket = thief ? '#ff583f' : '#599cf7'
  walkways.person(g, 0, 0, 0, o.stride * 0.57, thief ? 8 : 6, 1.3)
  g.lineCap = 'round'
  for (const d of [-1, 1]) {
    const wave = !thief && d > 0 ? Math.sin(time * 9) * 3 - 6 : swing * d
    line(g, 4 * d, 0, d * 7, wave, '#101629', 4.6)
    line(g, 4 * d, 0, d * 7, wave, jacket, 3.2)
    line(g, d * 7, wave, d * 7, wave - 2, '#efbc91', 2.3)
  }
  box(g, -5, -3, 10, 9, jacket, 2)
  box(g, -4.5, 2, 9, 1.5, thief ? '#ffb140' : '#c3eaff')
  box(g, -3.6, -5, 7.2, 6, '#131d2b', 3)
  box(g, -3, -5, 6, 2, thief ? '#3e2a2a' : '#704e33', 2)
  g.restore()
  if (carrying) satchel(g, o)
}
function progress(g, q, r, t, color) {
  g.save()
  g.strokeStyle = color
  g.lineWidth = 4
  g.beginPath()
  g.arc(q.x, q.y, r, -Math.PI / 2, TAU * t - Math.PI / 2)
  g.stroke()
  g.restore()
}
function soundWaves(g, p, time) {
  if (!(p.hornUntil > time) || p.deck || p.under) return
  g.save()
  g.translate(p.x, p.y)
  g.rotate(p.a)
  g.strokeStyle = '#ffcf77'
  g.lineWidth = 2
  g.globalAlpha = Math.min(1, (p.hornUntil - time) * 3)
  for (const d of [0, 10, 20]) {
    g.beginPath()
    g.arc(0, 0, 31 + d + (0.65 + time - p.hornUntil) * 48, -2.16, -0.98)
    g.stroke()
  }
  g.restore()
}
function responseMarker(g, r, time, walkways) {
  const { phase, unit, time: t } = r.response
  const color = '#75caff'
  if (phase !== 'held') {
    marker(g, unit, time, color, 'PATROL', 28)
    return
  }
  const car = r.car
  const remaining = holdSeconds - t
  progress(g, car, 36, remaining / holdSeconds, color)
  const distance = Math.hypot(unit.x - car.x, unit.y - car.y)
  const f = Math.min(1, (Math.min(t, remaining) * 62) / distance)
  const a = car.a
  const o = {
    x: unit.x + f * (car.x - unit.x) + 20 * Math.cos(a),
    y: unit.y + f * (car.y - unit.y) + 20 * Math.sin(a),
    a: f === 1 ? a - Math.PI / 2 : remaining < t ? a + Math.PI : a,
    stride: f === 1 ? 0 : f * distance,
    returning: true,
  }
  officer(g, o, walkways, time)
}
export function people(g, game, walkways) {
  const { active: r, drivers } = game.encounters
  const time = game.clock
  for (const o of drivers) {
    g.save()
    g.globalAlpha = Math.min(1, (5 - o.age) * 1.8)
    if (o.curbOwner) drawOwner(g, o, walkways)
    else walkways.person(g, o.x, o.y, o.a, o.stride * 0.6, o.id, 1.24)
    if (o.age < 1.6 && o !== game.reclaim?.driver) {
      glow(g, o.x, o.y, 19, orange, 0.23)
      box(g, o.x - 6, o.y - 24, 12, 14, '#07101e', 5)
      box(g, o.x - 1, o.y - 22, 2, 6, orange)
      box(g, o.x - 1, o.y - 15, 2, 2, orange)
    }
    g.restore()
  }
  if (game.dispute) {
    const { car, driver, phase, time: age, side } = game.dispute
    g.save()
    g.translate(car.x, car.y)
    g.rotate(car.a)
    if (time % 0.82 < 0.41) {
      for (const x of [-8, 8])
        for (const y of [-17, 17]) {
          glow(g, x, y, 18, '#ff9b17', 0.97)
          box(g, x - 2, y - 1.6, 4, 3.2, '#ffda70', 1)
        }
    }
    if (phase === 'approach' && age < 0.85) {
      g.translate(10 * side, -8)
      g.rotate(-side * Math.sin((age * Math.PI) / 0.85) * 1.13)
      box(g, -2, 0, 4, 15, '#14283b', 1)
      box(g, -1, 0, 2, 14, '#bbd6dd', 1)
    }
    g.restore()
    if (phase !== 'fight') {
      walkways.person(
        g,
        driver.x,
        driver.y,
        driver.a,
        driver.stride * 0.66,
        4,
        1.32,
      )
      if (phase === 'approach') marker(g, driver, time, '#ff9b47', '!', 13)
    }
  }
  soundWaves(g, game.p, time)
  if (game.reclaim) marker(g, game.reclaim.driver, time, orange, 'DRIVER')
  if (!r) return
  if (r.response) responseMarker(g, r, time, walkways)
  if (r.aid) {
    const q = extractions[r.id]
    const medic = { ...q.safe, stride: 0, a: q.safe.a + Math.PI }
    drawPerson(g, medic, walkways, time, false, false)
    box(g, medic.x - 5, medic.y + 3, 10, 9, '#73ffe4', 2)
    box(g, medic.x - 1, medic.y + 4, 2, 7, '#102d40')
    box(g, medic.x - 3, medic.y + 6, 6, 2, '#102d40')
    if (r.stage === 'trapped') {
      const a = q.wreck.a,
        f = r.hold / pullTime
      g.save()
      g.translate(q.wreck.x, q.wreck.y)
      g.rotate(a)
      const side = Math.sign(
        (q.door.x - q.wreck.x) * Math.cos(a) +
          (q.door.y - q.wreck.y) * Math.sin(a),
      )
      line(g, side * 9, -6, side * (10 + f * 10), 7 - f * 7, '#dbe6ef', 2)
      walkways.person(
        g,
        side * (5 + f * 10),
        3,
        (side * Math.PI) / 2,
        0,
        9,
        1.14,
      )
      g.restore()
      marker(g, q.door, time, orange, 'PULL', 17)
      progress(g, q.door, 18, f, mint)
    } else {
      const p = game.p
      g.save()
      g.translate(p.x, p.y)
      g.rotate(p.a)
      g.translate(-7, 1 + Math.sin(p.stride * 0.25))
      walkways.person(g, 0, 0, 0, p.stride * 0.55, 9, 1.25)
      g.lineCap = 'round'
      line(g, 0, 2, 10, 1, '#302137', 4.5)
      line(g, 0, 2, 10, 1, '#ffb04e', 3)
      g.restore()
      marker(g, q.safe, time, mint, 'MEDIC', 27)
    }
    return
  }
  if (r.pocket) {
    if (r.stage === 'drive') {
      marker(g, r.car, time, orange, 'WALLET', 31)
      return
    }
    const o = r.runner
    const alert = r.stage === 'approach'
    const color = alert ? '#ffcd53' : orange
    marker(
      g,
      o,
      time,
      color,
      alert
        ? 'PICKPOCKET'
        : r.stage === 'door'
          ? 'GETAWAY'
          : r.amount
            ? '$' + r.amount
            : 'WALLET',
    )
    drawPerson(g, o, walkways, time, true, false)
    if (alert) {
      progress(
        g,
        o,
        19,
        1 - Math.min(1, Math.hypot(o.x - game.p.x, o.y - game.p.y) / 145),
        color,
      )
      wallet(g, game.p, time)
    } else {
      const f = Math.min(1, (r.elapsed - r.taken) / 0.38)
      const p = game.p
      wallet(
        g,
        {
          x: p.x + (o.x - p.x) * f,
          y: p.y + (o.y - p.y) * f - Math.sin(f * Math.PI) * 14,
          a: o.a,
        },
        time,
      )
      if (r.car) marker(g, r.car, time, '#ffc156', 'CAR', 29)
      if (r.stage === 'door') progress(g, o, 18, r.hold / 1.55, '#ffde87')
    }
    return
  }
  if (r.theft || r.ride) {
    if (r.stage === 'return' || r.stage === 'drive') {
      if (!r.ride) drawPerson(g, r.owner, walkways, time, false, false)
      if (r.stage === 'drive') marker(g, r.car, time, orange, 'RECOVER', 32)
      else {
        const q = carCalls[r.id].drop
        marker(g, q, time, mint, 'RETURN', q.radius)
        progress(g, q, q.radius, r.hold, mint)
      }
    } else {
      if (
        r.stage === 'run' &&
        Math.hypot(r.runner.x - r.car.x, r.runner.y - r.car.y) > 52
      )
        marker(g, r.car, time, '#ffc156', r.ride ? 'YOUR CAR' : 'CAR', 29)
      marker(g, r.runner, time, orange, 'THIEF')
      drawPerson(g, r.runner, walkways, time, true, false)
      if (r.stage === 'door')
        progress(g, r.runner, 18, r.hold / 1.55, '#ffde87')
    }
    return
  }
  drawPerson(g, r.owner, walkways, time, false, false)
  if (r.stage === 'return') {
    marker(g, r.owner, time, mint, 'RETURN', 22)
    if (game.p.onFoot) satchel(g, game.p)
  } else if (r.stage === 'drive') {
    marker(g, r.car, time, orange, 'INTERCEPT', 31)
  } else {
    marker(g, r.runner, time, orange, r.stage === 'door' ? 'GETAWAY' : 'THIEF')
    drawPerson(g, r.runner, walkways, time, true, true)
    if (r.car) marker(g, r.car, time, '#ffc156', 'CAR', 29)
  }
}
export function sceneMap(g, game, x, y, w, h, full) {
  const e = game.encounters
  if (
    e.active ||
    game.contract ||
    game.taxi ||
    game.boostRun ||
    game.rescue ||
    game.heat ||
    game.clock < e.ready
  )
    return
  for (const s of [...scenes, ...carCalls, ...extractions]) {
    const u = x(s.start.x),
      v = y(s.start.y)
    if (u < 0 || u > w || v < 0 || v > h) continue
    g.save()
    g.translate(u, v)
    if (full) g.scale(0.65, 0.65)
    box(g, -13, -13, 26, 26, '#171c27', 6)
    box(g, -10, -10, 20, 20, orange, 5)
    if (s.safe) {
      box(g, -10, -10, 20, 20, mint, 5)
      box(g, -2, -7, 4, 14, '#121722')
      box(g, -7, -2, 14, 4, '#121722')
      g.restore()
      continue
    }
    if (s.drop) {
      box(g, -6, -6, 12, 10, '#121722', 3)
      box(g, -4, -4, 8, 3, orange, 1)
      box(g, -8, -1, 16, 6, '#121722', 2)
      for (const d of [-1, 1]) {
        box(g, d * 5 - 1, 1, 2, 2, orange)
        box(g, d * 5 - 1.5, 4, 3, 3, '#121722', 1)
      }
      g.restore()
      continue
    }
    box(g, -4, -7, 8, 7, '#121722', 2)
    box(g, -2, -5, 4, 4, orange)
    box(g, -7, -3, 14, 10, '#121722', 1.8)
    box(g, -5, 0, 10, 1, orange)
    g.restore()
  }
}
