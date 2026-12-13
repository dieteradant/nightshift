import { partners, recruitTeam, assistTime } from './partner.js'
import { crews } from './dispatch.js'
import { backupTeam, clearTime, pinTime, supportTime } from './crew-drive.js'
import { badge } from './boost-render.js'
import { glow, box } from './city.js'
import './crew-drive.css'

const el = (id) => document.getElementById(id)
const meters = (p, c) => Math.round(Math.hypot(p.x - c.x, p.y - c.y) / 9) + ' m'
function emblem(id, team) {
  const icon = el(id),
    crew = crews[team]
  if (icon.dataset.crew === crew.name) return
  icon.dataset.crew = crew.name
  icon.style.color = crew.color
  icon.innerHTML =
    '<svg viewBox="0 0 32 26" aria-hidden="true"><path fill="currentColor" d="' +
    crew.mark +
    '"/></svg>'
}
function partnerHUD(g, write, button) {
  const w = g.partner
  const team = w?.team ?? recruitTeam(g)
  if (team < 0) return
  const { name, skill } = partners[team]
  const wait = Math.ceil((w ? g.assistReady : g.recruitReady) - g.clock)
  const boarding = w && !g.p.onFoot && !w.riding
  button.hidden = false
  button.disabled = !g.p.onFoot || (!w && wait > 0) || !!g.fight
  const label = !w
    ? 'Recruit ' + name
    : boarding
      ? 'Wait for ' + name
      : w.riding
        ? name + ' aboard'
        : g.fight
          ? name + ' · ' + w.health + ' HP'
          : 'Dismiss ' + name
  button.title = label + (button.disabled ? '' : ' (Q)')
  button.style.setProperty('--tone', crews[team].color)
  button.style.setProperty(
    '--progress',
    g.fight ? w.health / 80 : (w?.hold || 0) / assistTime,
  )
  emblem('helpEmblem', team)
  write('helpLabel', label)
  write(
    'helpTeam',
    boarding
      ? 'Boarding · ' + meters(g.p, w)
      : g.fight
        ? 'Backing you up'
        : skill + (wait > 0 ? ' · ' + wait + 's' : w?.hold ? ' · Working' : ''),
  )
}
export function driversHUD(g, write) {
  const r = g.tail,
    b = g.support,
    team = b ? b.car.crew : backupTeam(g)
  const alert = el('rivalDrive'),
    button = el('backupCall')
  alert.hidden = !r
  button.hidden = team < 0
  el('hud').classList.toggle('tailed', !!r)
  if (r) {
    const crew = crews[r.team]
    const gap = Math.min(
      ...r.cars.map((c) => Math.hypot(c.x - g.p.x, c.y - g.p.y)),
    )
    emblem('rivalEmblem', r.team)
    const status = r.pinned
      ? 'Boxed in'
      : r.clear
        ? 'Escaping'
        : r.cars.length + ' ' + (r.cars.length === 1 ? 'car' : 'cars')
    const timer = r.pinned
      ? pinTime - r.pinned
      : r.clear
        ? clearTime - r.clear
        : 0
    write(
      'rivalLabel',
      r.pinned ? 'Move now' : r.clear ? crew.name : 'Lose ' + crew.name,
    )
    write(
      'rivalRange',
      status +
        ' · ' +
        (timer ? timer.toFixed(1) + 's' : Math.round(gap / 9) + ' m'),
    )
    alert.style.setProperty(
      '--tone',
      r.pinned ? '#ff536b' : r.clear ? '#68ffde' : crew.color,
    )
    alert.style.setProperty(
      '--progress',
      r.pinned
        ? r.pinned / pinTime
        : r.clear
          ? r.clear / clearTime
          : Math.max(0.03, 1 - gap / 800),
    )
  }
  if (team < 0) return partnerHUD(g, write, button)
  button.title = 'Call crew backup (Q)'
  const crew = crews[team],
    cool = Math.max(0, Math.ceil(g.backupReady - g.clock))
  emblem('helpEmblem', team)
  button.disabled = !!b || cool > 0
  button.style.setProperty('--tone', crew.color)
  button.style.setProperty('--progress', b?.mark ? b.left / supportTime : 0)
  write(
    'helpLabel',
    b
      ? b.mark
        ? 'Drawing one away'
        : 'On the way'
      : cool
        ? 'Radio cooldown'
        : 'Call backup',
  )
  write(
    'helpTeam',
    crew.name +
      (b
        ? ' · ' + (b.mark ? b.left.toFixed(1) + 's' : meters(g.p, b.car))
        : cool
          ? ' · ' + cool + 's'
          : ''),
  )
}
export function crewMap(ctx, g, x, y) {
  const w = g.partner
  if (w?.onFoot && Math.hypot(w.x - g.p.x, w.y - g.p.y) > 85) {
    const u = x(w.x),
      v = y(w.y)
    box(ctx, u - 5, v - 5, 10, 10, '#051324', 4)
    box(ctx, u - 3, v - 3, 6, 6, '#7affe0', 3)
  }
  const b = g.support
  if (b?.mark) {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(x(b.car.x), y(b.car.y))
    ctx.lineTo(x(b.mark.x), y(b.mark.y))
    ctx.strokeStyle = '#7affe0'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
  }
  for (const c of g.tail?.cars || []) badge(ctx, c.crew, x(c.x), y(c.y), 12)
  if (b) {
    const u = x(b.car.x),
      v = y(b.car.y)
    badge(ctx, b.car.crew, u, v, 13)
    box(ctx, u + 4, v - 15, 11, 11, '#021421', 3)
    box(ctx, u + 5, v - 11, 9, 3, '#7affe0')
    box(ctx, u + 8, v - 14, 3, 9, '#7affe0')
  }
}
export function driverMark(ctx, g, c) {
  const ally = c === g.support?.car,
    diverted = c === g.support?.mark
  const color = ally || diverted ? '#7affe0' : '#ff5169'
  ctx.save()
  ctx.translate(c.x, c.y)
  glow(ctx, 0, 0, 44, color, 0.27)
  ctx.translate(0, -38 + Math.sin(g.clock * 4) * 2)
  if (diverted) {
    box(ctx, -29, -10, 58, 14, '#071522', 4)
    ctx.font = 'bold 10px Barlow'
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText('DIVERTED', 0, 1)
  } else {
    badge(ctx, c.crew, 0, -9, 12)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(-7, 4)
    ctx.lineTo(7, 4)
    ctx.lineTo(0, 10)
    ctx.fill()
  }
  ctx.restore()
}
