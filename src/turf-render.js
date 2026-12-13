import { box, glow, line, TAU } from './city.js'
import { crews } from './dispatch.js'
import { districts, pitStatus } from './turf.js'
import { badge } from './boost-render.js'

export function territoryMap(g, game, x, y, w, h, full) {
  const job = game.contract?.job
  if (job) {
    if (job.turf == null) return
    const c = game.rival
    for (let i = game.contract.step; i < job.path.length - 1; i++) {
      const a = job.path[i],
        b = job.path[i + 1]
      line(g, x(a.x), y(a.y), x(b.x), y(b.y), crews[job.team].color + '88', 3)
    }
    badge(g, c.crew, x(c.x), y(c.y), 12)
    return
  }
  if (game.p.boat || game.room) return
  for (const [id, d] of districts.entries()) {
    const owner = game.turf.owners[id],
      color = crews[owner].color
    const u = x(d.pit.x),
      v = y(d.pit.y)
    const [left, top, right, bottom] = d.bounds
    if (full) {
      g.fillStyle = color + '1b'
      g.fillRect(x(left), y(top), x(right) - x(left), y(bottom) - y(top))
      g.strokeStyle = color + '7a'
      g.lineWidth = 1
      g.strokeRect(x(left), y(top), x(right) - x(left), y(bottom) - y(top))
    }
    if (u >= 0 && u <= w && v >= 0 && v <= h)
      badge(g, owner, u, v, full ? 10 : 13)
  }
}

function crewPit(g, game, people, d, id) {
  const q = d.pit,
    owner = game.turf.owners[id],
    color = crews[owner].color
  g.save()
  g.translate(q.x, q.y)
  glow(g, 0, 0, 82, color, 0.16)
  g.save()
  g.rotate(q.a)
  for (const dir of [-1, 1]) {
    for (const i of [-1, 1]) {
      const u = dir * 25,
        v = i * 57
      line(g, u, v, u - dir * 16, v, color, 2)
      line(g, u, v, u, v - i * 21, color, 2)
    }
    const y = dir * 27
    const x = d.trust ? 17 : 40
    box(g, x - 5, y - 7, 10, 14, '#030916', 2)
    box(g, x - 4, y - 6, 8, 11, color, 2)
    box(g, x - 3, y - 3, 6, 2, '#161f2b')
    people.person(g, x - 1, y - dir * 13, -Math.PI / 2, 0, id + 3, 1.25)
    box(g, x - 4, y - dir * 13 - 3, 7, 5, color, 1.5)
  }
  g.restore()
  const status = pitStatus(game)
  const y = -76 + Math.sin(game.clock * 3) * 2
  badge(g, owner, 0, y, 17)
  box(g, -25, y + 19, 50, 16, '#07101a', 4)
  g.fillStyle = color
  g.font = '900 italic 11px Barlow'
  g.textAlign = 'center'
  g.fillText('PIT', 0, y + 31)
  if (status === 'repair') {
    g.strokeStyle = color
    g.lineWidth = 4
    g.beginPath()
    g.arc(0, 0, 50, -TAU / 4, TAU * (game.pitHold / 1.2 - 0.25))
    g.stroke()
  }
  g.restore()
}
export function localPits(g, game, view, people) {
  if (game.contract || game.p.boat) return
  for (const [i, d] of districts.entries()) {
    if (
      Math.abs(d.pit.x - view.x) > view.w / 2 + 120 ||
      Math.abs(d.pit.y - view.y) > view.h / 2 + 120
    )
      continue
    crewPit(g, game, people, d, i)
  }
}

export function raceGrid(g, job) {
  const { x, y } = job.path[0]
  g.save()
  g.translate(x, y)
  g.rotate(job.start.a)
  g.globalAlpha = 0.78
  for (let row = 0; row < 2; row++)
    for (let col = -6; col < 6; col++)
      box(
        g,
        col * 6,
        -40 + row * 6,
        6.1,
        6.1,
        (row + col) % 2 ? '#e7ebea' : '#0a1a2a',
      )
  for (const d of [-1, 1]) {
    const u = 17 * d
    const color = d > 0 ? crews[job.team].color : '#e4efff'
    line(g, u - 13, 30, u + 13, 30, color, 2)
    for (const j of [-1, 1]) line(g, u + 13 * j, 30, u + 13 * j, 21, color, 2)
  }
  g.restore()
}
export function raceMark(g, game) {
  const { step, job } = game.contract
  const team = crews[job.team],
    rival = game.rival
  const goal = job.steps[step],
    next = job.steps[step + 1]
  const color = team.color
  g.save()
  g.translate(goal.x, goal.y)
  const r = goal.radius
  glow(g, 0, 0, r + 25, color, 0.26)
  for (const [width, tone] of [
    [6, '#08101abf'],
    [2.5, color],
  ]) {
    g.strokeStyle = tone
    g.lineWidth = width
    g.beginPath()
    g.arc(0, 0, r, 0, TAU)
    g.stroke()
  }
  if (next) {
    g.rotate(Math.atan2(next.x - goal.x, goal.y - next.y))
    for (const offset of [0, 16, 32]) {
      const y = -offset - ((game.clock * 25) % 15) + 17
      line(g, -13, y + 8, 0, y, color, 5)
      line(g, 0, y, 13, y + 8, color, 5)
    }
  } else {
    const prev = job.path[step]
    g.rotate(Math.atan2(goal.x - prev.x, prev.y - goal.y))
    for (let i = -6; i < 6; i++)
      for (let j = -1; j < 2; j++)
        box(g, i * 7, j * 7, 7.2, 7.2, (i + j) % 2 ? '#ffffff' : '#09101a')
  }
  g.restore()
  badge(g, rival.crew, rival.x, rival.y - 46 + Math.sin(game.clock * 4) * 2, 14)
}
