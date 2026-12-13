import { metroView } from './metro-render.js'
import { canTakeOver, approach, cabCommand, stopsServed } from './metro.js'
import { stations } from './places.js'
import { box, glow, line } from './city.js'
import {
  locals,
  dwell,
  spacing,
  carNumber,
  mailTarget,
  inReach,
  finalStop,
  leaving,
  selectExit,
  lastLeg,
  trainMotion,
} from './rail.js'
import './rail.css'

function dot(g, x, y, r, color) {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
}
function text(g, s, x, y, n, color, align = 'center') {
  g.textAlign = align
  g.textBaseline = 'middle'
  g.font = '800 ' + n + 'px "Barlow Condensed", sans-serif'
  g.fillStyle = color
  g.fillText(s, x, y)
}

function tunnel(g, room, w, h, camera, motion, l) {
  const { offset } = motion
  const left = camera - w / 2,
    right = camera + w / 2
  box(g, left, -h / 2, w, h, '#101722')
  for (const d of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const y = d * (103 + j * 7)
      box(g, left, y, w, 4, '#04080f')
      box(g, left, y, w, 1, j === 3 ? '#834e2b' : '#3e4b59')
    }
    for (
      let k = Math.floor((left + offset) / 112) - 1;
      k <= (right + offset) / 112;
      k++
    ) {
      const x = k * 112 - offset
      box(g, x, 94 * d, 9, 65 * d, '#253441')
      box(g, x, 94 * d, 2, 65 * d, '#566373')
      box(g, x + 5, d * 148, 84, 5, '#020814')
      if (k % 3 === 0) {
        box(g, x - 23, 126 * d, 56, 7, '#08101d')
        box(g, x - 21, 126 * d + 2, 52, 3, '#daefff')
        glow(g, x + 4, d * 127, 79, '#75bcff', 0.46)
      } else {
        box(g, x + 9, d * 124, 16, 24, '#050d17')
        dot(g, x + 17, d * 124 + 6, 2, k % 2 ? '#ff6835' : '#3ff9c6')
      }
    }
  }
  // The walls and platform glide past the windows at the same speed.
  const ride = room.local.phase === 'ride'
  const arriving = ride && room.elapsed > l.seconds / 2
  const dx = (arriving ? (l.seconds - 3) * 520 : 0) - offset
  if (Math.abs(dx - camera) > 1000 + w / 2) return
  g.save()
  g.translate(dx, 0)
  const title = (arriving ? room.to : room.place).name.toUpperCase()
  for (let x = -864; x < 864; x += 24) {
    for (let y = -157; y < -90; y += 12) box(g, x, y, 23, 11, '#67747c')
    for (let y = 92; y < 180; y += 24) box(g, x, y, 23, 23, '#58616c')
  }
  box(g, -864, -140, 1728, 6, l.color)
  box(g, -864, 95, 1728, 12, '#ffc252')
  for (let x = -861; x < 864; x += 5) box(g, x, 99, 2, 4, '#9b682a')
  for (let i = -2; i <= 2; i++) {
    const x = i * spacing
    box(g, x - 110, -134, 220, 35, '#0e1420', 2)
    text(g, title, x, -117, 15, '#ffffff')
    for (const a of [-1, 1]) {
      box(g, x + a * 177 - 9, 118, 18, 40, '#182c32', 2)
      box(g, x + a * 177 - 7, 118, 14, 30, '#277162', 2)
      glow(g, x + a * 177, 111, 53, '#bfebff', 0.25)
    }
  }
  g.restore()
}
const coats = [
  '#f5af52',
  '#327d99',
  '#e46353',
  '#32415e',
  '#ad85d0',
  '#4ba998',
  '#e2ddcb',
  '#b34f72',
]
const complexions = ['#ca8959', '#f4bd86', '#925c44', '#df946a', '#804636']
function rider(g, city, x, y, a, id, stride, seated) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  g.lineCap = 'round'
  const bob = seated ? 0 : Math.sin(stride * 0.33) * 3.2
  const fabric = coats[(id * 5) % coats.length],
    skin = complexions[id % 5]
  dot(g, 1, 1, 9, '#06101c55')
  for (const d of [-1, 1]) {
    const foot = seated ? -10 : -1 + d * bob
    line(g, d * 3, 0, d * 3.5, foot, '#1a2636', 4.7)
    line(
      g,
      d * 3.5,
      foot,
      d * 3.6,
      foot - 1.6,
      id % 2 ? '#e1e4dc' : '#111923',
      3.3,
    )
  }
  city.walkways.person(g, 0, 0, 0, stride, id, 1.05)
  box(g, -7, -4, 14, 9, fabric, 3)
  for (const d of [-1, 1]) {
    line(g, d * 6, 1, d * 7, -3 - bob * d, fabric, 3.8)
    const hand = d * (seated ? 4 : 6)
    line(g, d * 7, -3 - bob * d, hand, -6 - bob * d, fabric, 3)
    dot(g, hand, -6 - bob * d, 1.6, skin)
  }
  if (seated && id % 3 === 0) {
    box(g, -2.5, -11, 5, 7, '#102233', 0.7)
    box(g, -1.7, -10, 3.4, 4.7, '#c8eeff')
  }
  dot(g, 0, 0, 5, '#080e2088')
  dot(g, 0, -2.2, 4, skin)
  const hair = [
    '#291c22',
    '#34222a',
    '#b7733a',
    '#171822',
    '#786259',
    '#dfb878',
  ][id % 6]
  if (id % 4 === 0) dot(g, 0, 3.3, 3.7, hair)
  dot(g, 0, -0.8, 4.15, hair)
  if (id % 5 === 1) {
    dot(g, 0, -1.2, 4.5, '#263448')
    box(g, -3, -7, 6, 3, '#465b74', 1.5)
  } else line(g, -2, 0, -1, 1, '#ffffff2b', 1.3)
  g.restore()
}

const seats = [-84, -56, -28, 0, 28, 56, 84]
function coach(g, n, room, city, l, open, target, t) {
  const x = n * spacing
  g.save()
  g.translate(x, 0)
  box(g, -199, -80, 402, 173, '#03060bc9', 10)
  box(g, -198, -83, 396, 166, '#647586', 9)
  box(g, -196, -82, 392, 160, '#bdcfda', 7)
  box(g, -191, -75, 382, 150, '#111f2a', 6)
  for (let j = -186; j < 188; j += 16) {
    box(g, j, -70, 15.5, 140, '#535d6b')
    box(g, j, -10, 15.5, 20, '#5e6773')
  }
  for (const d of [-1, 1]) {
    box(g, -185, d * 34 - 1, 370, 1.3, '#ffd78b9e')
    box(g, -192, d * 78 - 1.5, 384, 3, l.color)
    box(g, -106, d * 54 - 18, 212, 37, '#192a43', 4)
    for (const [i, u] of seats.entries()) {
      const y = d * 56
      box(g, u - 13, y - 15, 26, 30, '#143966', 4)
      box(g, u - 12, y - 14, 24, 26, '#247fba', 4)
      box(g, u - 10, y + d * 9 - 1, 20, 3, '#8bdcf3', 1)
      const id = (n + 2) * 46 + i + (d === 1 ? 10 : 1)
      const marked = target && target.x === x + u && target.y === y
      if (marked || i % 3 === 0 || id % 4 !== 0) {
        const shift = 0.6 * Math.sin(id + t * 1.35)
        rider(g, city, u, y - d * 2 + shift, d > 0 ? 0 : Math.PI, id, 0, true)
        if (marked) {
          glow(g, u, y, 36, '#ffb527', 0.5)
          g.beginPath()
          g.arc(u, y, 15 + Math.sin(t * 5), 0, Math.PI * 2)
          g.strokeStyle = '#ffcf5a'
          g.lineWidth = 2
          g.stroke()
          const sign = d * 26
          box(g, u - 9, sign - 8, 18, 16, '#101923', 3)
          box(g, u - 6, sign - 5, 12, 10, '#ffc552', 1)
          box(g, u - 1, sign - 5, 2, 6, '#825422')
        }
      }
    }
    for (const side of [-1, 1]) {
      const u = side * 135
      box(g, u - 22, d * 73 - 8, 44, 16, '#06131e')
      for (const k of [-1, 1]) {
        const v = u + k * (10 + 20 * (d > 0 ? open : 0))
        box(g, v - 9.5, d * 74 - 6, 19, 12, '#afbec9', 1)
        box(g, v - 7, d * 74 - 3, 14, 6, '#233c50', 1)
      }
      if (d > 0) {
        box(g, u - 18, 64, 36, 2, open ? '#5affce' : '#ffb456')
        if (open > 0) glow(g, u, 65, 56, '#9effda', open * 0.4)
      }
      const pole = side * 112
      dot(g, pole + 2, d * 26 + 2, 6, '#111622a8')
      dot(g, pole, d * 26, 5, '#223645')
      dot(g, pole - 1, d * 26 - 1, 3.8, '#dfecf0')
      dot(g, pole - 1, d * 26 - 1, 2, '#8599a5')
      box(g, side * 174 - 12, d * 54 - 15, 24, 30, '#1b303e', 3)
      text(g, String(n + 2), side * 174, d * 54, 17, l.color)
      glow(g, side * 72, d * 44, 90, '#b3eeff', 0.16)
    }
  }
  for (const side of [-1, 1]) {
    if (n === side) continue
    const u = side * 191
    box(g, u - 14, -21, 28, 42, '#172431')
    box(g, u - 14, -17, 28, 34, '#596573')
    for (let j = -10; j <= 14; j += 5) box(g, u + j, -17, 1.5, 34, '#212a35')
  }
  // Passengers alternate doors at each stop. Incoming and outgoing
  // groups briefly share the doorway in separate files.
  const atStop = room.local.phase === 'stop'
  const f = atStop ? Math.min(1, Math.max(0, (room.elapsed - 0.38) / 1.8)) : 0
  for (const side of [-1, 1]) {
    for (const boarding of atStop ? [false, true] : [false]) {
      const leg = room.local.index + (!boarding && atStop ? -room.local.dir : 0)
      const id = 57 + 10 * n + side * 2 + leg
      const u = side * 135 + (leg % 2 ? 7 : -7) + Math.sin(t * 2 + n) * 1.25
      const stride = boarding ? 1 - f : f
      const y = 38 + stride * 111
      rider(g, city, u, y, boarding ? 0 : Math.PI, id, stride * 111, false)
    }
  }
  g.restore()
}

function lineBoard(g, room, l, width) {
  const r = room.local
  const stop = r.phase === 'stop'
  const limit = stop ? dwell : l.seconds
  const left = Math.max(0, limit - room.elapsed)
  const w = Math.min(width - 26, 426),
    x = -w / 2
  const urgent = !stop && left < 5
  const color = urgent ? '#ffb45c' : l.color
  box(g, x, -204, w, 47, '#060d18f2', 5)
  box(g, x, -204, 4, 47, color, 2)
  dot(g, x + 25, -181, 13, l.color)
  text(g, l.name[0], x + 25, -180, 16, '#06141f')
  text(
    g,
    stop ? 'NOW AT' : leaving(r) || lastLeg(r) ? 'GET OFF AT' : 'NEXT STOP',
    x + 46,
    -192,
    10,
    color,
    'left',
  )
  const station = room.to.name.toUpperCase()
  text(
    g,
    station,
    x + 46,
    -174,
    Math.min(18, ((w - 119) * 1.85) / station.length),
    'white',
    'left',
  )
  text(
    g,
    stop && (leaving(r) || finalStop(r)) ? 'EXIT' : Math.ceil(left) + 's',
    -x - 13,
    -180,
    23,
    color,
    'right',
  )
  box(g, x, -158, (w * left) / limit, 2.4, color)
}

export function railView(g, game, city, courier) {
  const room = game.room,
    r = room.local,
    l = locals[r.line],
    a = room.actor,
    t = game.clock
  if (r.cab) return metroView(g, game, l)
  const motion = trainMotion(room)
  const { width: w, height: h } = g.canvas
  const z = Math.min(w / 336, h / 524, Math.max(w / 776, h / 690))
  const width = w / z,
    height = h / z
  const cap = Math.max(0, 626 - width / 2)
  const x = Math.max(-cap, Math.min(cap, a.x))
  const y = h * 0.5
  g.setTransform(z, 0, 0, z, w / 2 - x * z, y)
  tunnel(g, room, width, height, x, motion, l)
  const target = mailTarget(r)
  const open =
    r.phase === 'ride'
      ? 0
      : Math.min(1, room.elapsed * 3, (dwell - room.elapsed) * 3)
  g.save()
  g.translate(0, motion.speed * Math.sin(t * 14) * 0.82)
  for (let n = -1; n <= 1; n++)
    if (Math.abs(n * spacing - x) < width / 2 + 206)
      coach(g, n, room, city, l, open, target, t)
  if (motion.speed > 0) {
    // Soft pools of fluorescent light sweep across the cutaway.
    g.save()
    g.beginPath()
    g.rect(-606, -74, 1212, 148)
    g.clip()
    for (
      let j = Math.floor((x - width / 2 + motion.offset) / 336);
      j <= (x + width / 2 + motion.offset + 100) / 336;
      j++
    ) {
      const u = j * 336 - motion.offset
      for (const d of [-1, 1])
        glow(g, u, d * 72, 110, '#b3e1ff', motion.speed * 0.21)
    }
    g.restore()
  }
  if (!r.parcel && r.phase === 'ride') {
    box(g, 569, -20, 24, 40, '#112635', 4)
    for (let i = 0; i < 4; i++)
      box(g, 585, -16 + i * 9, 4, 5, i % 2 ? '#58ffda' : l.color)
    glow(g, 582, 0, 30, l.color, 0.4)
    box(g, 529, -68, 65, 21, '#04101e', 3)
    text(g, 'DRIVE  →', 561, -57, 13, '#58ffda')
  }
  courier(g, a, t, null, city.walkways)
  if (r.parcel === 1) {
    const u = a.x - 4 - Math.sin(a.a) * 5,
      v = a.y - 3 + Math.cos(a.a) * 5
    box(g, u - 1, v - 1, 10, 8, '#593e20', 1)
    box(g, u, v, 8, 6, '#ffb73e', 1)
    box(g, u + 3, v, 2, 4, '#fff0ad')
  }
  if (target && !inReach(a, target)) {
    const dx = target.x - a.x,
      dy = target.y - a.y
    const vertical =
      Math.abs(dx) < 27 || (Math.abs(a.y) > 15 && Math.abs(dx) > 55)
    const sign = vertical
      ? Math.sign(Math.abs(dx) > 55 ? -a.y : dy)
      : Math.sign(dx)
    g.save()
    g.translate(a.x, a.y)
    g.rotate((vertical ? Math.PI / 2 : 0) + (sign < 0 ? Math.PI : 0))
    const u = (vertical ? 19 : 30) + 2 * Math.sin(5 * t)
    for (let i = 0; i < 2; i++) {
      const v = u + 7 * i
      for (const d of [-1, 1]) line(g, v, 5 * d, v + 4, 0, '#ffdb68', 2.4)
    }
    g.restore()
  }
  g.restore()
  g.translate(x, 0)
  lineBoard(g, room, l, width)
  // A miniature consist tracks both the courier and the active passenger.
  box(g, -127, 149, 254, 57, '#060d18ef', 6)
  for (let j = -1; j <= 1; j++) {
    box(g, j * 78 - 37, 155, 74, 25, '#324251', 3)
    text(g, 'CAR ' + (j + 2), j * 78, 162, 10, '#e1e9ee')
  }
  dot(g, (a.x * 78) / spacing, 174, 4, '#50ffd0')
  if (target) dot(g, (target.x * 78) / spacing, 174, 3, '#ffbb36')
  text(
    g,
    r.done +
      ' DELIVERED    ·    $' +
      r.cash +
      '    ·    ' +
      r.combo +
      ' IN A ROW',
    0,
    193,
    12,
    '#ecf5f8',
  )
}

const el = (id) => document.getElementById(id)
let wasDriving = false
export function railHUD(game, write) {
  const room = game.room,
    r = room?.local
  el('hud').classList.toggle('on-rail', !!r)
  el('platform').hidden = !r
  el('takeCab').hidden = !canTakeOver(room)
  if (el('hud').classList.toggle('driving-train', !!r?.cab) !== wasDriving) {
    wasDriving = !!r?.cab
    document.querySelector('#touch [data-key=up]').textContent = wasDriving
      ? 'Accelerate'
      : '↑'
    document.querySelector('#touch [data-key=down]').textContent = wasDriving
      ? 'Brake'
      : '↓'
  }
  el('cabLine').hidden = el('cabDash').hidden = !r?.cab
  if (!r) return
  if (r.cab) return driverHUD(room, write)
  const stop = r.phase === 'stop',
    target = mailTarget(r)
  const ready = inReach(room.actor, target)
  const terminal = !stop && lastLeg(r)
  const action = stop
    ? 'Get off'
    : !target
      ? leaving(r)
        ? 'Stay aboard'
        : 'Next stop'
      : r.parcel
        ? 'Hand over'
        : 'Pick up'
  const task = stop
    ? 'Doors open'
    : !target
      ? 'Delivery complete'
      : (r.parcel ? 'Deliver' : 'Collect') + ' · Car ' + carNumber(target.x)
  write('run', 'Night Mail · ' + locals[r.line].name)
  write('task', task)
  write('carAction', terminal && !target ? 'Last stop' : action)
  el('useCar').disabled = (terminal && !target) || (!!target && !ready)
  el('platform').hidden = !target || terminal
  el('platform').setAttribute('aria-pressed', String(leaving(r)))
  write('platformLabel', leaving(r) ? 'Stay aboard' : 'Get off next')
  el('distance').hidden = true
}

function driverHUD(room, write) {
  const r = room.local,
    c = r.cab,
    l = locals[r.line],
    dash = el('cabDash')
  const { stop, gap, aligned, due, offset, cue } = approach(room)
  const command = cabCommand(room)
  const board = el('cabLine')
  const last = r.exit ?? (r.dir === 1 ? l.stops.length - 1 : 0)
  const key = [r.line, r.origin, r.index, r.dir, last, stop].join('/')
  if (board.dataset.route !== key) {
    board.dataset.route = key
    board.style.setProperty('--route-color', l.color)
    board.replaceChildren()
    const heading = document.createElement('small')
    heading.textContent = l.name + ' local'
    board.append(heading)
    for (let i = r.origin; (last - i) * r.dir >= 0; i += r.dir) {
      const station = document.createElement('span')
      station.textContent = stations[l.stops[i]].name
      station.className =
        (i - r.index) * r.dir < 0
          ? 'past'
          : i === r.index + (stop ? 0 : r.dir)
            ? 'next'
            : ''
      board.append(station)
    }
  }
  write('run', l.name + ' local · ' + (stop ? 'At station' : 'Next stop'))
  write('task', room.to.name)
  el('distance').hidden = true
  el('platform').hidden = stop || c.auto
  el('platform').setAttribute('aria-pressed', 'false')
  write('platformLabel', 'Hand over')
  el('useCar').disabled = !stop && (!aligned || c.auto)
  write('carAction', stop ? 'Get off' : 'Open doors')
  write('cabSpeed', String(Math.round(Math.abs(c.speed) * 2.237)))
  write('cabRangeLabel', stop ? 'Served' : gap < 0 ? 'Past stop' : 'To stop')
  write(
    'cabRange',
    stop
      ? stopsServed(c)
      : (Math.abs(gap) < 10
          ? Math.abs(gap).toFixed(1)
          : Math.round(Math.abs(gap))) + ' m',
  )
  write('cabTimerLabel', stop ? 'Doors' : due < 0 ? 'Late' : 'On time')
  write(
    'cabTimer',
    stop
      ? Math.ceil(dwell - room.elapsed) + ' s'
      : Math.ceil(Math.abs(due)) + ' s',
  )
  write('cabPrompt', command)
  write('cabIncome', '$' + c.earnings)
  dash.dataset.state =
    stop || aligned
      ? 'open'
      : c.auto
        ? 'auto'
        : cue || c.assist || gap < 0
          ? 'brake'
          : 'drive'
  dash.style.setProperty('--route-color', l.color)
  // From the start of the approach the marker predicts where braking
  // now would stop the train. A centred marker earns the precision bonus.
  dash.style.setProperty(
    '--position',
    Math.max(1, Math.min(99, stop ? 50 : 50 - offset * 1.65)) + '%',
  )
}
// Selecting an upcoming station changes only the exit request. The
// underlying ride stays paused until the player resumes.
export function railPause(game, save) {
  const r = game.room?.local,
    list = el('railStops')
  el('menu').classList.toggle('rail-map', !!r)
  list.hidden = !r
  list.replaceChildren()
  if (!r) return
  const l = locals[r.line]
  list.style.setProperty('--route-color', l.color)
  el('menuTitle').textContent = l.name + ' local'
  el('subtitle').textContent =
    'Choose your stop. Walk to each gold ring and press F to collect or deliver before the next station. Three in a row earns $180 extra.'
  el('resume').textContent = r.cab ? 'Resume driving' : 'Resume ride'
  if (r.cab?.auto)
    el('subtitle').textContent =
      'The driver will let you off at the next station.'
  else if (r.cab)
    el('subtitle').textContent =
      'Accelerate, then hold the brake as the marker enters the green band. Open the doors within 6 m of the sign. Choose a station to end your shift there.'
  else if (!r.parcel)
    el('subtitle').textContent += ' Walk to the right end of car 3 to drive.'
  const terminal = r.dir === 1 ? l.stops.length - 1 : 0
  for (let i = r.origin; l.stops[i] != null; i += r.dir) {
    const id = l.stops[i],
      station = stations[id]
    const b = document.createElement('button')
    b.dataset.stop = String(i)
    b.disabled = !!r.cab?.auto || (i - r.index) * r.dir <= 0
    const label = document.createElement('span')
    label.textContent = station.name
    b.append(label)
    const transfers = locals.filter((q) => q !== l && q.stops.includes(id))
    for (const q of transfers) {
      const badge = document.createElement('i')
      badge.textContent = q.name[0]
      badge.style.backgroundColor = q.color
      badge.title = q.name + ' local'
      b.append(badge)
    }
    const note = document.createElement('small')
    b.append(note)
    const active = i === (r.exit ?? terminal)
    b.setAttribute('aria-pressed', String(active))
    note.textContent = active
      ? 'Exit'
      : i === r.index
        ? r.phase === 'stop'
          ? 'Here'
          : 'From'
        : i === r.index + r.dir
          ? 'Next'
          : ''
    b.onclick = () => {
      if (selectExit(game, i)) {
        save()
        railPause(game, save)
        list
          .querySelector('[data-stop="' + i + '"]')
          .focus({ preventScroll: true })
      }
    }
    list.append(b)
  }
}

// Hide street jobs while underground. Plot each stop at its entrance,
// with the selected stretch and the train's position above the other lines.
export function railMap(g, room, x, y) {
  const r = room.local,
    l = locals[r.line]
  const end = r.exit ?? (r.dir === 1 ? l.stops.length - 1 : 0)
  const point = (id) => [x(stations[id].x), y(stations[id].y)]
  g.save()
  box(g, 0, 0, g.canvas.width, g.canvas.height, '#040c18a8')
  g.lineJoin = 'round'
  g.lineCap = 'round'
  for (const [i, route] of locals.entries()) {
    const u = 30 + 138 * i
    dot(g, u, 34, 11, route.color)
    text(g, route.name[0], u, 34, 15, '#03111b')
    text(g, route.name.toUpperCase(), u + 17, 34, 15, '#eaf6ff', 'left')
    g.beginPath()
    for (const id of route.stops) g.lineTo(...point(id))
    g.strokeStyle = route.color + '85'
    g.lineWidth = 4
    g.stroke()
  }
  const pos = (i) => point(l.stops[i])
  g.beginPath()
  for (let i = r.index; (end - i) * r.dir >= 0; i += r.dir) g.lineTo(...pos(i))
  g.strokeStyle = '#071421'
  g.lineWidth = 9
  g.stroke()
  g.lineWidth = 5
  g.strokeStyle = l.color
  g.stroke()
  const names = [
    'Times Square',
    'Columbus Circle',
    'Grand Central',
    'Penn Station',
    'Flatiron',
    'Union Square',
    'West 4 St',
    'Spring St',
    'Delancey St',
    'Canal St',
    'City Hall',
    'World Trade Center',
    'Wall St',
    'South Ferry',
    'York St',
    'High St',
    'Borough Hall',
  ]
  for (const [id, title] of names.entries()) {
    const [u, v] = point(id)
    const left = [0, 1, 3, 6, 7, 9, 11, 12, 13, 14, 15, 16].includes(id)
    const selected = l.stops[end] === id
    const color = selected
      ? '#ffd373'
      : l.stops.includes(id)
        ? '#f2faff'
        : '#b0c2d6'
    dot(g, u, v, selected ? 9 : 6, '#071323')
    dot(g, u, v, selected ? 6 : 3.6, color)
    g.font = '700 14px Barlow'
    g.textAlign = left ? 'right' : 'left'
    g.lineWidth = 4
    g.strokeStyle = '#07111d'
    g.strokeText(title, u + (left ? -14 : 14), v)
    g.fillStyle = color
    g.fillText(title, u + (left ? -14 : 14), v)
  }
  const [a, b] = pos(r.index)
  const [c, d] = r.phase === 'ride' ? pos(r.index + r.dir) : [a, b]
  const t = trainMotion(room).offset / ((l.seconds - 3) * 520)
  const u = a + (c - a) * t,
    v = b + (d - b) * t
  dot(g, u, v, 10, '#071322')
  dot(g, u, v, 7, '#5affd7')
  dot(g, u, v, 3, '#08241e')
  dot(g, 30, 685, 5, '#5affd7')
  text(g, 'TRAIN', 43, 685, 14, 'white', 'left')
  dot(g, 115, 685, 5, '#ffd373')
  text(g, 'EXIT', 128, 685, 14, 'white', 'left')
  g.restore()
}
