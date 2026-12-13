import { canPunch } from './scuffle.js'
import { corners, cornerReady, challenger } from './clashes.js'
import { partners } from './partner.js'
import { crews } from './dispatch.js'
import { styles, ringSize } from './bouts.js'
import { box, glow, line, TAU } from './city.js'

const mint = '#58ffda',
  gold = '#ffce55',
  red = '#ff5a47'
function arc(g, r, color, width, a = 0, b = TAU) {
  g.beginPath()
  g.arc(0, 0, r, a, b)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
function label(g, x, y, text, color, size = 7) {
  g.save()
  g.translate(x, y)
  g.font = 'italic 800 ' + size + 'px "Barlow Condensed"'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const w = g.measureText(text).width + 8
  box(g, -w / 2, -size * 0.86, w, size * 1.72, '#060d18f2', 2)
  g.fillStyle = color
  g.fillText(text, 0, 0)
  g.restore()
}
const marks = crews.map((c) => new Path2D(c.mark))
export function arena(g, game, people) {
  const { job } = game.contract
  const time = game.clock,
    team = game.fight.team,
    color = crews[team].color
  g.save()
  g.translate(job.x, job.y)
  const shadow = g.createRadialGradient(0, 0, 80, 0, 0, 230)
  shadow.addColorStop(0, '#00092200')
  shadow.addColorStop(0.52, '#03081d82')
  shadow.addColorStop(1, '#020818ce')
  box(g, -1000, -1000, 2000, 2000, shadow)
  g.fillStyle = '#06102288'
  g.beginPath()
  g.arc(0, 0, ringSize, 0, TAU)
  g.fill()
  g.save()
  g.globalAlpha = 0.25
  g.scale(2.4, 2.4)
  g.translate(-16, -13)
  g.fillStyle = color
  g.fill(marks[team])
  g.restore()
  for (const r of [ringSize - 6, ringSize + 3]) arc(g, r, color + '99', 0.7)
  arc(g, ringSize, '#07101b', 4.4)
  arc(g, ringSize, color, 1.6)
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32
    g.save()
    g.rotate(a)
    if (i % 4 === 0) {
      box(g, -2.7, -94, 5.4, 8, '#02091a', 1)
      box(g, -2, -94, 4, 4, color, 1)
      glow(g, 0, -92, 25, color, 0.58 + 0.15 * Math.sin(time * 5 + i))
    } else {
      line(g, 0, -85, 0, -81, '#ffffffe5', 0.7)
      const walk = i * 14 + Math.sin(time * 4 + i) * 4
      const y =
        -101 + Math.sin(i * 9.3) * 5 + Math.sin(time * 5 + i * 0.48) * 1.5
      people.person(g, 0, y, Math.PI, walk, (i * 7) % 14, 1.1)
      const jacket = [
        color,
        '#97725f',
        '#52698a',
        '#186379',
        '#bf554a',
        '#674286',
        '#415558',
      ][i % 7]
      box(g, -4.8, y - 4, 9.6, 8, jacket, 3)
      box(g, -3.3, y - 2.5, 6.6, 6.5, '#201827', 3)
      box(g, -2.8, y - 0.6, 5.6, 3, i % 4 === 2 ? color : '#6c5047', 1)
      box(g, -2, y + 2.6, 4, 1.3, '#d89768', 1)
      for (const side of [-1, 1]) {
        const dy = 6 + Math.sin(time * 6 + i * 7) * 3
        line(g, 3 * side, y, side * 6, y + dy, '#070e1c', 3.6)
        line(g, 3 * side, y, side * 6, y + dy, jacket, 2.7)
        box(g, side * 6 - 1, y + dy - 1, 2.4, 2.4, '#e3ac85', 1)
      }
    }
    g.restore()
  }
  g.restore()
}
function attackArc(g, o) {
  const s = styles[o.type]
  const color = o.wind < 0.28 ? gold : red
  g.save()
  g.translate(o.x, o.y)
  g.rotate(o.a)
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, s.reach, -2.86, -0.28)
  g.fillStyle = color + '4a'
  g.fill()
  arc(g, s.reach, color, 1.4, -2.86, -0.28)
  arc(
    g,
    s.reach - 2.4,
    '#fffbee',
    1,
    -2.86,
    -2.86 + 2.58 * (1 - o.wind / s.wind),
  )
  g.restore()
}
export function gloves(g, swing, color, side, guard, street = false) {
  const skin = side < 0 ? '#b5734a' : '#edb08b'
  // Shoulders rotate with the swinging arm. Offset the gloves so the
  // fighter's head and the direction they face remain readable.
  g.save()
  g.rotate(Math.sin((swing / 0.21) * Math.PI) * side * 0.28)
  if (!street) {
    box(g, -6.8, -2, 13.6, 8, '#080e20', 3)
    box(g, -6, -2, 12, 7, color, 3)
    box(g, -3.5, 3, 7, 2, '#071229', 1)
    box(g, -2.6, 3, 5.2, 0.7, '#e1f4ff', 0.4)
  }
  const f = Math.sin((swing / 0.21) * Math.PI)
  g.lineCap = 'round'
  for (const d of [-1, 1]) {
    const j = d === side ? f : 0,
      x = d * ((guard ? 5.3 : 8) - j * 3.5),
      y = (guard ? -8.8 : d === side ? -6 : -3) - j * 12
    const elbow = d * (8 - j * 2)
    for (const [w, col] of [
      [4.8, '#050d21'],
      [3.4, skin],
    ]) {
      line(g, 5 * d, 1, elbow, 2 - j * 9, col, w)
      line(g, elbow, 2 - j * 9, x, y, col, w)
    }
    if (street) {
      box(g, x - 2.2, y - 2.2, 4.4, 4.4, '#19152a', 2)
      box(g, x - 1.6, y - 1.8, 3.2, 3.5, skin, 1.4)
      continue
    }
    box(g, x - 2.8, y - 3, 5.6, 6, '#09101a', 2)
    box(g, x - 2.1, y - 2.6, 4.2, 4.4, color, 1.6)
    line(g, x - 1.3, y + 1, x + 1.3, y + 1, '#fff8dd', 0.8)
  }
  if (!street) {
    box(g, -3.9, -6, 7.8, 8, '#0a0c18', 3.5)
    box(g, -3.3, -5.7, 6.6, 6.7, skin, 3)
    box(g, -3.5, -4, 7, 6, '#251923', 3)
    box(g, -2.8, -3.6, 5.6, 3.5, '#573a35', 2)
    box(g, -3.6, -4.8, 7.2, 1.7, color, 0.8)
  }
  g.restore()
  if (f > 0.15) arc(g, 12 + f * 7, color + 'bb', 1.25, -2.24, -0.91)
}
export function drawPartner(g, game, people) {
  const w = game.partner,
    color = crews[w.team].color
  g.save()
  g.translate(w.x, w.y)
  glow(g, 0, 0, 26, mint, 0.26)
  g.save()
  g.rotate(w.a)
  arc(g, 13, '#041729de', 2.8)
  for (let i = 0; i < 4; i++)
    arc(
      g,
      13,
      w.hit ? '#fff' : mint,
      1.45,
      (i * TAU) / 4 + 0.12,
      ((i + 1) * TAU) / 4 - 0.12,
    )
  people.person(g, 0, 0, 0, w.stride * 0.66, 7 + w.team, 1.32)
  if (game.fight) gloves(g, w.swing, color, w.team === 0 ? 1 : -1, false)
  else {
    box(g, -5.8, -2, 11.6, 8, '#071322', 3)
    box(g, -5, -2, 10, 7, color, 2.4)
    box(g, -3, 3, 6, 1, mint)
    box(g, -3.4, -5, 6.8, 7, '#221626', 3)
    box(g, -3, -5, 6, 2.5, color, 1.4)
  }
  g.restore()
  const y = w.y > game.p.y ? 23 : -23
  label(g, 0, y, partners[w.team].name.toUpperCase(), mint, 8)
  if (w.health < 80 || game.fight) {
    box(g, -12, y + 5, 24, 4, '#040b16', 1)
    box(g, -11, y + 6, (22 * w.health) / 80, 2, w.health < 25 ? red : mint, 0.5)
  }
  g.restore()
}
export function freeSwing(g, game) {
  if (!canPunch(game)) return
  const { p, clock, swing } = game
  if (swing && clock - swing.at < 0.3) {
    const t = (clock - swing.at) / 0.3
    g.save()
    g.translate(p.x, p.y)
    g.rotate(swing.a)
    gloves(g, 0.21 * (1 - t), mint, 1, false, true)
    g.restore()
    if (swing.x != null) {
      g.save()
      g.translate(swing.x, swing.y)
      g.globalAlpha = 1 - t
      for (let i = 0; i < 8; i++) {
        g.rotate(TAU / 8)
        line(g, 5 + t * 12, 0, 13 + t * 15, 0, i % 2 ? gold : '#fff', 1.8)
      }
      g.restore()
    }
    return
  }
  const q = game.punchTarget
  if (!q) return
  g.save()
  g.translate(q.x, q.y)
  g.rotate(Math.atan2(q.y - p.y, q.x - p.x))
  for (const color of ['#150f1bd4', '#ffcb78'])
    arc(g, 11, color, color === '#ffcb78' ? 1.5 : 3.3, -1.02, 1.02)
  g.restore()
}
export function rivals(g, game, people) {
  const f = game.fight ?? game.clash,
    time = game.clock,
    p = game.p
  const clash = game.clash || f.clash
  const actors = f.clash ? [f.clash.ally, ...f.actors] : f.actors
  const color =
    f.roadside || f.walker ? '#ff9b47' : crews[f.team ?? f.owner].color
  if (game.fight)
    for (const o of f.actors) if (o.wind && !o.foe) attackArc(g, o)
  for (const o of actors) {
    const color =
      f.roadside || f.walker ? '#ff9b47' : crews[o.team ?? f.team].color
    if (!o.health && !o.fall) continue
    const s = styles[o.type]
    g.save()
    g.translate(o.x, o.y)
    if (o.fall) {
      g.globalAlpha = Math.min(1, o.fall * 2)
      g.rotate((0.76 - o.fall) * 3)
      g.scale(1, 1.5)
    }
    g.save()
    g.rotate(o.a + Math.PI * (o.stun ? 0.07 : 0))
    if (o.type === 1) g.scale(1.18, 1.18)
    arc(g, 13, '#07101ad1', 2)
    arc(g, 13, o.stun ? 'white' : color, 1)
    people.person(g, 0, 0, 0, o.stride * 0.66, f.walker?.id ?? 4 + o.type, 1.32)
    if (!f.walker) {
      box(g, -5, -3, 10, 9, '#17192a', 2)
      box(g, -5, 0, 10, 4, color, 1)
      box(g, -3.6, -5, 7.2, 6, '#281629', 2)
      box(g, -3, -5, 6, 2, o.type === 2 ? gold : color, 1)
    }
    gloves(g, o.swing, color, o.type === 0 ? 1 : -1, o.guard, !!f.walker)
    g.restore()
    if (o.health) {
      if (clash) {
        const left = actors[0].x <= actors[1].x ? actors[0] : actors[1]
        const x = (o === left ? -1 : 1) * 36
        line(g, 0, -12, x, -23, color, 1)
        g.translate(x, -11)
        label(g, 0, -26, crews[o.team].name.toUpperCase(), color, 8)
        if (f.clash?.ally === o) label(g, 0, -9, 'ALLY', mint)
      }
      const y = clash ? -19 : o.y > p.y + 8 ? 17 : -19
      box(g, -13, y, 26, 4, '#040b16', 1)
      box(g, -12, y + 1, (24 * o.health) / s.health, 2, color, 0.4)
      if (!game.clash && o !== f.clash?.ally && (o.guard || o.wind)) {
        label(
          g,
          0,
          y + (clash || y > 0 ? 10 : -7),
          o.wind ? (o.wind < 0.28 ? 'COUNTER' : 'DODGE') : 'GUARD',
          o.wind ? (o.wind < 0.28 ? gold : red) : color,
          6,
        )
      }
    }
    g.restore()
  }
  if (game.fight) {
    g.save()
    g.translate(p.x, p.y)
    g.rotate(p.a)
    if (f.dash) {
      arc(g, 16, mint, 1.6)
      glow(g, 0, 0, 24, mint, 0.45)
    }
    if (f.hit) arc(g, 15, red, 1.7)
    gloves(g, f.swing, mint, f.combo % 2 ? 1 : -1, false, !!f.walker)
    g.restore()
  }
  if (f.flash) {
    const { x, y, label: text, life } = f.flash
    g.save()
    g.globalAlpha = Math.min(1, life * 5)
    const d = (0.42 - life) * 37
    label(
      g,
      x + (clash ? 0 : 10),
      y - (clash ? 17 : 34) - d,
      text,
      text === 'BLOCK' ? color : text === 'DOWN' ? gold : '#ffffff',
      9,
    )
    if (d < 9)
      for (let k = 0; k < 8; k++) {
        const a = (k * TAU) / 8 + time * 0.3
        line(
          g,
          x + Math.cos(a) * (d + 7),
          y + Math.sin(a) * (d + 7),
          x + Math.cos(a) * (d + 12),
          y + Math.sin(a) * (d + 12),
          '#ffe595',
          1.2,
        )
      }
    g.restore()
  }
}

export function clashMap(g, game, x, y, w, h, full) {
  if (game.contract || game.room || game.heat || game.fight || !game.turf)
    return
  corners.forEach((s, id) => {
    const u = x(s.x),
      v = y(s.y)
    if (u < 0 || u > w || v < 0 || v > h || !cornerReady(game, id)) return
    const owner = game.turf.owners[id]
    g.save()
    g.translate(u, v)
    if (full) g.scale(0.7, 0.7)
    g.rotate(Math.PI / 4)
    box(g, -10, -10, 20, 20, '#060d18', 3)
    box(g, -7, -7, 6, 14, crews[owner].color, 1)
    box(g, 1, -7, 6, 14, crews[challenger(owner, id)].color, 1)
    g.restore()
  })
}
