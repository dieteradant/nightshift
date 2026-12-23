import { drawCurbDriver } from './curb-render.js'
import { footActive } from './foot-powers.js'
import { exchange, rideAvailable } from './duo-street.js'
import { jumpMarks, jumpMap, raisedRamp } from './jump-render.js'
import { patrolMarker } from './traffic-patrol-view.js'
import { blockPaint, blockMap } from './block-render.js'
import { drivingTow, localCar, aligned, wrecker } from './tow.js'
import { offset, lift as towLift } from './freight.js'
import { atBay } from './service.js'
import {
  yards,
  freeTruck,
  nearestCargo,
  deliveryBay,
  readyToHitch,
} from './yards.js'
import { freightBay, drawTrailer, paintStops } from './freight-render.js'
import { railView, railMap } from './rail-view.js'
import { drawFerry, riverTraffic, ferryMap } from './ferry-render.js'
import { filmMap, reelMarks, playback } from './reel-render.js'
import { arcadeMap, arcadeMarks } from './overtime-render.js'
import { speedLine, lightMap, switchSigns } from './lights-render.js'
import { phoneMap, booths } from './phone-render.js'
import { crewMap, driverMark } from './crew-drive-view.js'
import { busStops, busMap, busBadge } from './shuttle-render.js'
import { insideGarage } from './lockup.js'
import { drawLockup } from './lockup-render.js'
import { people, sceneMap } from './encounter-render.js'
import {
  freeSwing,
  arena,
  rivals,
  drawPartner,
  clashMap,
} from './bout-render.js'
import { localPits, raceMark, raceGrid, territoryMap } from './turf-render.js'
import { fireMarker, fireFX, scorch } from './fire-render.js'
import { flash, crewsOnScene, rescueMarker } from './medic-render.js'
import { boostMap, boostMark, hunterMark, targetColor } from './boost-render.js'
import { officer, airPatrol, searchMap } from './patrol-render.js'
import { radius } from './taxi.js'
import { surveyedHeight } from './survey.js'
import { crossing } from './bridge.js'
import { lift, cameraHeight } from './camera.js'
import { drawIsland, drawBoat, entrances } from './waterfront.js'
import {
  outside,
  beyond,
  span,
  roads,
  visible,
  shores,
  core,
} from './island.js'
import { places } from './places.js'
import { roomView } from './room-view.js'
import { terrainView } from './relief.js'
import { weather } from './weather.js'
import { drawRain } from './rain-render.js'
import { Particles } from './particles.js'
import { Quality } from './quality.js'
import { settings } from './settings.js'
import { pinColor } from './boost-render.js'
import { drawVisitors } from './park-life-render.js'
import { drawBridges } from './park-render.js'
import { bridges, hills, tavern } from './terrain.js'
import {
  firstRow,
  parkSouth,
  parkTop,
  parkBottom,
  besidePark,
} from './broadway.js'
import { parkRoads, lakes, landmarks, parkY, streetNumber } from './park.js'
import { makeLampPass } from './vehicle-lights.js'
import { bays } from './service.js'
import { drawPresses, pressMap } from './press-render.js'
import { precinctMarks, impoundMap, passEffect } from './precinct-render.js'
import { supplyMap, supplyMarks, powerEffects } from './recovery-render.js'
import {
  scoutMap,
  salvageMarks,
  serviceMarks,
  sprayEffect,
  wrench,
  fumes,
} from './service-render.js'
import { bodyFor, makeFleet } from './vehicles.js'
import { diagonalX, north, south, half } from './broadway.js'
import { Buildings } from './buildings.js'
import {
  W,
  H,
  RX,
  RY,
  COLS,
  ROWS,
  clamp,
  route,
  dist,
  street,
  streets,
} from './game.js'
import { box, glow, line, TAU } from './city.js'

const mint = '#58ffda'
function amber(g, time) {
  const d = Math.sin(time * 16) > 0 ? 1 : -1
  glow(g, 12 * d, -1, 35, '#ff8607', 0.85)
  box(g, d * 7 - 3, -3, 6, 3, '#fff6b8', 1)
}
function towBar(g, game) {
  const t = game.towed
  const pin = offset(game.p, -21)
  if (t) {
    for (const d of [-1, 1]) {
      const q = offset(t, 20)
      const x = q.x + Math.cos(t.a) * d * 7,
        y = q.y + Math.sin(t.a) * d * 7
      line(g, pin.x, pin.y, x, y, '#101922', 5)
      line(g, pin.x, pin.y, x, y, '#ffbd50', 2.4)
      if (game.p.braking) {
        const rear = offset(t, -21)
        glow(
          g,
          rear.x + Math.cos(t.a) * d * 6,
          rear.y + Math.sin(t.a) * d * 6,
          18,
          '#ff1215',
          0.95,
        )
      }
    }
  } else {
    const c = localCar(game)
    if (!c) return
    const q = offset(c, towLift.bar)
    const color = aligned(game.p, c) ? mint : gold
    line(g, pin.x, pin.y, q.x, q.y, color, 1.4)
    ring(g, q.x, q.y, 9, color, 2)
  }
}
function car(g, c, time, sprites, signs) {
  if (c.cargoId != null) return drawTrailer(g, c, c.cargoId)
  const { canvas, front, finish } = bodyFor(sprites, c)
  const hero = c.boost != null
  g.save()
  if (c.air > 0) {
    g.save()
    g.translate(c.x + c.air * 0.22, c.y + c.air * 0.12)
    g.rotate(c.a)
    g.fillStyle = '#030711bb'
    g.shadowBlur = 5 + c.air * 0.12
    g.shadowColor = '#03040c'
    g.beginPath()
    g.roundRect(-11, -25, 22, 50, 6)
    g.fill()
    g.restore()
  }
  g.translate(c.x, c.y - (c.air || 0) * 0.62)
  g.rotate(c.a)
  if (c.phase === 'depart') g.globalAlpha = Math.min(1, 4 - c.elapsed)
  if (hero) {
    const size = 1 + Math.min(0.52, (c.air || 0) * 0.005)
    g.scale(size, size * (1 - Math.min(0.12, Math.abs(c.vz || 0) / 1300)))
  }
  g.scale(hero ? 1.05 : 1, hero ? 1.05 : 1)
  if (c.race) {
    glow(g, 0, 0, 42, '#ffaa30', 0.66)
    ring(g, 0, 0, 30, '#ffc056', 2)
  }
  if (hero) glow(g, 0, 1, 37, '#ff3b0a', 0.34)
  g.drawImage(canvas, -27, -40, 54, 80)
  signs.reflect(g, c, finish)
  if (c.localBus) busBadge(g, c.localBus)
  if (c.beacon) flash(g, time)
  if (c.style === wrecker && hero) amber(g, time)
  for (const d of [-1, 1]) {
    if (c.damage >= 100) {
      if ((!c.parked || c.breakdown != null) && time % 0.9 < 0.45)
        for (const end of [-1, 1])
          glow(g, 7 * d, front * end, 14, '#ff9600', 0.98)
      continue
    }
    if (c.parked && !c.indicator) continue
    glow(
      g,
      6 * d,
      -front,
      c.highBeam ? 26 : hero ? 13 : 8,
      '#b3dcff',
      c.highBeam ? 0.95 : hero ? 0.5 : 0.23,
    )
    glow(g, 6 * d, front, c.braking ? 14 : 9, '#ff0011', c.braking ? 0.64 : 0.4)
    if (c.indicator === d && (time + c.style * 0.15) % 0.8 < 0.4) {
      for (const y of [-front, front]) {
        glow(g, 8 * d, y, 16, '#ff940e', 0.85)
        box(g, 8 * d - 2, y - 1.5, 4, 3, '#ffda70', 1)
      }
    }
    if (c.style === 8 && !hero && !c.segment && !c.lane)
      glow(
        g,
        7 * d,
        0,
        55,
        d === 1 ? '#115eff' : '#ff203c',
        Math.sin(time * 21) * d > 0 ? 0.89 : 0.14,
      )
    if (c.boosting) {
      glow(g, d * 6, 26, 24, '#009aff')
      line(g, 6 * d, 23, 6 * d, 40 + 6 * Math.sin(time * 60), '#b2fffb', 2)
    }
  }
  g.restore()
  fumes(g, c, time)
}
function ring(g, x, y, r, color, width = 1) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
function courier(g, p, time, target, walkways, ghost = false) {
  const ink = p.driverColor || mint
  g.save()
  if (target) {
    g.save()
    g.translate(target.x, target.y)
    g.rotate(target.a)
    g.lineCap = 'round'
    for (const x of [-14, 14])
      for (const y of [-28, 28]) {
        g.beginPath()
        g.moveTo(x * 0.45, y)
        g.lineTo(x, y)
        g.lineTo(x, y * 0.68)
        g.lineWidth = 3.6
        g.strokeStyle = '#041214dd'
        g.stroke()
        g.lineWidth = 1.65
        g.strokeStyle = ink
        g.stroke()
      }
    g.restore()
  }
  g.translate(p.x, p.y)
  g.rotate(p.a)
  const pulse = 13 + Math.sin(time * 4) * 0.6
  glow(g, 0, 0, 24, ink, 0.24)
  ring(g, 0, 0, pulse, '#031919be', 2.8)
  ring(g, 0, 0, pulse, ink, 1.2)
  g.fillStyle = ink
  g.fill(new Path2D('M0 -21 L5 -15 L0 -16 L-5 -15Z'))
  if (ghost) g.globalAlpha *= 0.3 + 0.12 * Math.sin(time * 8)
  // The courier wears a ink jacket and a dark messenger bag over an
  // animated aerial pose. Feet and hands swing with distance travelled.
  const step = p.speed > 1 ? Math.sin(p.stride * 0.34) * (p.sprint ? 6 : 4) : 0
  g.lineCap = 'round'
  for (const d of [-1, 1]) {
    const y = 2 + step * d
    line(g, 2 * d, 0, 2.6 * d, y, '#101725', 3.5)
    line(g, 2.6 * d, y, 2.6 * d, y - 1.4, '#e8eeee', 2.2)
  }
  walkways.person(g, 0, 0, 0, p.stride * 0.6, 3, 1.18)
  for (const d of [-1, 1]) {
    const y = -step * d * 0.84
    line(g, 3 * d, 0, 6 * d, y, '#06202a', 4.3)
    line(g, 3 * d, 0, 6 * d, y, p.driverColor || '#30e1ba', 3.1)
    line(g, 6 * d, y - 1, 6 * d, y - 2, '#ffc59b', 2)
  }
  box(g, -5, -3, 10, 7, p.driverColor || '#18b99e', 3)
  box(g, -4.5, 1.5, 9, 4, '#122131', 1.4)
  box(g, -3, 2.2, 6, 1, '#ffb444')
  box(g, -3, -4.5, 6, 6.3, '#262335', 3)
  box(g, -2.6, -4.3, 5.2, 4.3, '#f4f4e8', 2.1)
  g.restore()
}
const gold = '#ffcb54'
function taxiStop(g, game, walkways) {
  const { p, taxi: t, clock, departure } = game
  function person(q, car, f, id, leaving = false) {
    const curbX = q.x + Math.cos(q.a) * q.side,
      curbY = q.y + Math.sin(q.a) * q.side
    const dx = car.x - curbX,
      dy = car.y - curbY
    const length = Math.hypot(dx, dy)
    const walk = f * Math.max(0, length - 11)
    const angle = Math.atan2(dx, -dy)
    const x = curbX + Math.sin(angle) * walk,
      y = curbY - Math.cos(angle) * walk
    walkways.person(
      g,
      x,
      y,
      angle + (leaving ? Math.PI : 0),
      walk * 0.6,
      id + 6,
      1.35,
    )
    if (!leaving) {
      glow(g, x, y, 20, gold, 0.25)
      ring(g, x, y, 13, gold, 1.5)
      const h = y - 36 + Math.sin(clock * 4) * 2
      box(g, x - 21, h, 42, 16, '#080e16', 4)
      g.fillStyle = gold
      g.font = '900 italic 11px Barlow'
      g.textAlign = 'center'
      g.fillText('TAXI', x, h + 12)
    }
  }
  g.save()
  if (departure && clock - departure.at < 1.6) {
    g.globalAlpha = Math.min(1, (1.6 - clock + departure.at) * 2)
    person(
      departure.q,
      departure,
      Math.max(0, 1 - clock + departure.at),
      departure.id,
      true,
    )
    g.globalAlpha = 1
  }
  if (t) {
    const q = game.goal
    glow(g, q.x, q.y, radius, gold, 0.2)
    ring(g, q.x, q.y, radius, '#09101a99', 4)
    ring(g, q.x, q.y, radius, gold, 1.7)
    g.setLineDash([6, 7])
    ring(g, q.x, q.y, radius - 6, '#ffdc8999', 2)
    g.setLineDash([])
    if (t.wait) {
      g.strokeStyle = '#fff9cd'
      g.lineWidth = 5
      g.beginPath()
      g.arc(q.x, q.y, radius, -Math.PI / 2, t.wait * TAU - Math.PI / 2)
      g.stroke()
    }
    if (!t.riding) person(q, p, t.wait, game.trips)
    else {
      box(g, q.x - 29, q.y - radius - 18, 58, 17, '#080e16', 4)
      g.fillStyle = gold
      g.font = '900 italic 10px Barlow'
      g.textAlign = 'center'
      g.fillText('DROP OFF', q.x, q.y - radius - 6)
    }
  }
  g.restore()
}
function streetMarks(g, game, cars, walkways) {
  const { rival, p, clock, match } = game
  if (rival.onFoot && !rival.deck) courier(g, rival, clock, null, walkways)
  if (!match.relay) return
  g.save()
  g.textAlign = 'center'
  g.font = 'italic 800 14px "Barlow Condensed"'
  const goal = game.goal
  for (const c of cars) {
    if (c.deck) continue
    if (c.banked) {
      box(g, c.x - 11, c.y - 8, 22, 16, '#080e19db', 4)
      g.fillStyle = match.drivers[c.banked - 1].p.driverColor
      g.fillText('✓', c.x, c.y + 5)
    } else if (p.onFoot && c.stand != null) {
      const focus = c.x === goal?.x && c.y === goal?.y
      const y = c.y - 36 + 2 * Math.sin(5 * clock)
      if (focus) glow(g, c.x, y, 28, p.driverColor, 0.48)
      box(g, c.x - 17, y - 11, 34, 19, focus ? p.driverColor : '#090f21ed', 5)
      g.fillStyle = focus ? '#061920' : '#e5e9f9'
      g.fillText('CAR', c.x, y + 3)
    }
  }
  if (!p.onFoot && exchange(game)) {
    const { x, y, radius: r } = goal
    const color = p.driverColor
    glow(g, x, y, r * 1.3, color, 0.24)
    ring(g, x, y, r, '#0a1422c9', 6)
    ring(g, x, y, r, color, 2)
    g.setLineDash([12, 9])
    ring(g, x, y, r - 7, color, 2)
    g.setLineDash([])
    box(g, x - 44, y - 12, 88, 24, '#0b1325eb', 5)
    g.fillStyle = color
    g.fillText('⇄  SWAP CARS', x, y + 5)
  }
  g.restore()
}
function marker(g, q, time, last, checkpoint) {
  g.save()
  g.translate(q.x, q.y)
  const t = (time * 0.83) % 1
  if (q.radius && !q.height) {
    ring(g, 0, 0, q.radius, '#62ffdc6b', 2.5)
    if (q.boat) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const u = Math.cos(a) * q.radius,
          v = Math.sin(a) * q.radius + Math.sin(time * 4 + i) * 2
        glow(g, u, v, 39, mint, 0.44)
        box(g, u - 5, v - 8, 10, 16, '#07272e', 4)
        box(g, u - 4, v - 6, 8, 7, '#92fff0', 2)
      }
    }
  }
  glow(g, 0, 0, 66, mint, 0.32)
  ring(g, 0, 0, 37, mint, 1.8)
  ring(g, 0, 0, 32, '#63ffde88', 0.8)
  g.globalAlpha = 1 - t
  ring(g, 0, 0, 38 + t * 19, mint, 1.5)
  g.globalAlpha = 1
  g.translate(0, -9 + Math.sin(time * 3) * 3)
  g.save()
  g.rotate(Math.PI / 4)
  g.shadowColor = '#2dffbd'
  g.shadowBlur = 18
  box(g, -14, -14, 28, 28, mint, 4)
  g.restore()
  if (last) {
    line(g, -5, 7, -5, -7, '#001c1a', 2)
    box(g, -4, -7, 11, 7, '#001c1a')
  } else if (checkpoint) {
    for (const y of [-5, 1]) {
      line(g, -6, y + 4, 0, y, '#04221c', 2.4)
      line(g, 0, y, 6, y + 4, '#04221c', 2.4)
    }
  } else {
    g.strokeStyle = '#04221c'
    g.lineWidth = 1.6
    g.stroke(
      new Path2D(
        'M0 -8 L7 -4 V4 L0 8 L-7 4 V-4 Z M-7 -4 L0 0 L7 -4 M0 0V8 M-3.5 -6 L3.5 -2',
      ),
    )
  }
  g.fillStyle = mint
  g.fill(new Path2D('M-6 24 L0 29 L6 24Z'))
  g.restore()
}
function pin(g, q, time) {
  const t = (time * 0.7) % 1
  g.save()
  g.translate(q.x, q.y)
  glow(g, 0, 0, 70, pinColor, 0.3)
  ring(g, 0, 0, 36, pinColor, 2)
  g.globalAlpha = 1 - t
  ring(g, 0, 0, 36 + 22 * t, pinColor, 1.5)
  g.globalAlpha = 1
  g.translate(0, -12 + Math.sin(time * 3) * 3)
  pinShape(g, 15)
  g.restore()
}
const drop = new Path2D(
  'M0 16C-9 4 -12 0 -12 -6A12 12 0 0 1 12 -6C12 0 9 4 0 16Z',
)
function pinShape(g, r) {
  g.save()
  g.scale(r / 13, r / 13)
  g.lineWidth = 3
  g.strokeStyle = '#180a1c'
  g.stroke(drop)
  g.fillStyle = pinColor
  g.fill(drop)
  box(g, -4.5, -10.5, 9, 9, '#2a0f27', 5)
  g.restore()
}
function guide(g, path, team) {
  const color = team
    ? team + 'dc'
    : path.at(-1)?.taxi
      ? '#ffcb54cf'
      : '#5dffdaab'
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = dist(a, b)
    g.save()
    g.translate(a.x, a.y)
    g.rotate(Math.atan2(b.x - a.x, a.y - b.y))
    for (let k = i === 1 ? 73 : 30; k < d - 44; k += 39) {
      line(g, -6, -k, 0, -k - 5, color, 2.2)
      line(g, 0, -k - 5, 6, -k, color, 2.2)
    }
    g.restore()
  }
}
// Bake a small shaded-relief layer for the city map. The street network,
// labels, transit symbols and park paths are drawn over it at full resolution.
let reliefMap
function drawTopography(g, x, y) {
  const pitch = 80,
    left = -5200,
    top = -24000
  if (!reliefMap) {
    reliefMap = document.createElement('canvas')
    reliefMap.width = 275
    reliefMap.height = 830
    const ctx = reliefMap.getContext('2d')
    const pixels = ctx.createImageData(reliefMap.width, reliefMap.height)
    for (let i = 0; i < pixels.width * pixels.height; i++) {
      const u = left + ((i % pixels.width) + 0.5) * pitch
      const v = top + (Math.floor(i / pixels.width) + 0.5) * pitch
      const z = surveyedHeight(u, v)
      if (!z) continue
      const shade =
        (surveyedHeight(u + pitch, v + pitch) -
          surveyedHeight(u - pitch, v - pitch)) *
        0.64
      const h = z / 330
      pixels.data.set(
        [25 + h * 50 + shade, 33 + h * 30 + shade, 44 + h * 6 + shade, 225],
        4 * i,
      )
    }
    ctx.putImageData(pixels, 0, 0)
  }
  g.drawImage(
    reliefMap,
    x(left),
    y(top),
    x(left + pitch * reliefMap.width) - x(left),
    y(top + pitch * reliefMap.height) - y(top),
  )
}
// The two panes use the same street geometry but different headings,
// opponents and race progress. Clamp distant rivals to the radar edge.
function patrolMap(g, game, x, y) {
  for (const c of game.police) {
    if (c.holding) continue
    const color = Math.sin(game.clock * 12) > 0 ? '#ff3d61' : '#479bff'
    ring(g, x(c.x), y(c.y), 7, '#061027', 3)
    box(g, x(c.x) - 6, y(c.y) - 6, 12, 12, color, 6)
    if (c.officer) ring(g, x(c.officer.x), y(c.officer.y), 5, '#ff495f', 3)
  }
  if (game.airUnit) {
    const h = game.airUnit
    ring(g, x(h.x), y(h.y), 9, '#bde6ff', 3)
    line(g, x(h.x), y(h.y), x(h.lightX), y(h.lightY), '#d0edffbb', 3)
  }
  if (game.blockade) blockMap(g, game.blockade, x, y)
}

function duoRadar(g, game, x, y, r) {
  const { match: m, p, rival, goal } = game
  if (m.patrols) {
    searchMap(g, game, x, y, r / 1510)
    for (const driver of m.drivers) patrolMap(g, driver, x, y)
  }
  if (goal && !m.roam) {
    const path =
      m.cargo || p.onFoot ? [p, goal] : [p, ...m.course.steps.slice(game.score)]
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      line(
        g,
        x(a.x),
        y(a.y),
        x(b.x),
        y(b.y),
        i === 1 ? p.driverColor : p.driverColor + '88',
        5,
      )
      ring(g, x(b.x), y(b.y), i === 1 ? 10 : 6, '#09101a', 7)
      ring(g, x(b.x), y(b.y), i === 1 ? 10 : 6, p.driverColor, 4)
    }
  }
  if (m.street)
    for (const q of game.parked) {
      if (!q.banked && Math.abs(q.x - p.x) < 1510 && Math.abs(q.y - p.y) < 1510)
        box(g, x(q.x) - 5, y(q.y) - 5, 10, 10, '#fff5ba', 2)
    }
  if (!m.passenger) {
    const dx = x(rival.x) - r,
      dy = y(rival.y) - r
    const factor = Math.min(1, (r - 16) / Math.hypot(dx, dy))
    const u = r + factor * dx,
      v = r + factor * dy
    box(g, u - 11, v - 11, 22, 22, '#06101c', 11)
    box(g, u - 8, v - 8, 16, 16, rival.driverColor, 8)
  }
  g.save()
  g.translate(r, r)
  g.rotate(p.a)
  const arrow = new Path2D('M0 -18L12 13L0 8L-12 13Z')
  g.strokeStyle = '#050e20'
  g.lineWidth = 5
  g.stroke(arrow)
  g.fillStyle = p.driverColor
  g.fill(arrow)
  g.restore()
}
// Convert a point on the overview (0 to 1 on both axes) to the street grid.
export const mapPoint = (u, v) => ({
  x: ((u * 486 - 26) * 27600) / (486 - 52) - 8300,
  y: ((v * 720 - 16) * 70000) / (720 - 35) + parkTop,
})
export function map(g, game, r, full = false) {
  const p = game.p
  // The overview is laid out at 486 by 720 and drawn at the canvas density.
  const density = full ? g.canvas.width / 486 : 1
  g.setTransform(density, 0, 0, density, 0, 0)
  const w = g.canvas.width / density,
    h = g.canvas.height / density
  // On the overview, spread the avenues out to leave room for labels.
  // The radar keeps equal scale in both axes for steering.
  const scale = full ? (h - 35) / 70000 : r / (p.boat ? 3900 : 1510)
  const hor = full ? (w - 52) / 27600 : scale
  const x = (v) => (full ? 26 + (v + 8300) * hor : w / 2 + (v - p.x) * hor)
  const y = (v) =>
    full ? 16 + (v - parkTop) * scale : h / 2 + (v - p.y) * scale
  g.clearRect(0, 0, w, h)
  box(g, 0, 0, w, h, '#0b111af5')
  const road = (a, b, c, d, thickness, color) =>
    line(g, x(a), y(b), x(c), y(d), color, thickness)
  const mapView = { ...p, w: w / hor, h: h / scale }
  if (full || outside(mapView)) {
    box(g, 0, 0, w, h, '#092335')
    for (const coords of shores) {
      g.beginPath()
      for (let i = 0; i < coords.length; i += 2)
        g.lineTo(x(coords[i]), y(coords[i + 1]))
      g.closePath()
      g.fillStyle = '#19212c'
      g.fill()
      g.strokeStyle = '#6795a3'
      g.lineWidth = 1.6
      g.stroke()
    }
    if (full) drawTopography(g, x, y)
    const list = full ? roads : visible(mapView, 'roads', 100)
    for (const r of list)
      road(
        r.x,
        r.y,
        r.u,
        r.v,
        full ? (r.w > 52 ? 1.5 : 0.85) : r.w * scale * 2,
        full ? '#475767' : '#556272',
      )
    road(span.x, span.y, span.u, span.v, full ? 4 : 180 * scale, '#c38c46')
  }
  const parkWidth = x(4 * W) - x(W),
    parkHeight = y(parkBottom) - y(parkTop)
  const panel = y(parkTop) < h && y(parkBottom) > 0 && x(W) < w && x(4 * W) > 0
  if (panel) {
    box(g, x(W), y(parkTop), parkWidth, parkHeight, '#164334')
    for (const lake of lakes) {
      g.beginPath()
      for (const q of lake) g.lineTo(x(q.x), y(q.y))
      g.closePath()
      g.fillStyle = '#0a263e'
      g.fill()
      g.strokeStyle = '#50868e'
      g.lineWidth = 1
      g.stroke()
    }
    for (const path of parkRoads) {
      if (!full && path.points.every((q) => y(q.y) < -130 || y(q.y) > h + 130))
        continue
      g.beginPath()
      for (const q of path.points) g.lineTo(x(q.x), y(q.y))
      g.strokeStyle = path.cross ? '#acc6c3' : '#83a890'
      g.lineWidth = full ? (path.cross ? 3 : 2.5) : 103 * scale
      g.lineJoin = 'round'
      g.stroke()
    }
  }
  if (panel) {
    for (const b of bridges) {
      box(g, x(b.x) - 4, y(b.y) - 5, 8, 10, '#8a7f68', 1)
      box(g, x(b.x) - 2, y(b.y) - 5, 4, 10, '#c7cdbc')
    }
    for (const hill of hills) {
      const a = x(hill.x),
        b = y(hill.y)
      if (!full && a > 0 && a < w && b > 0 && b < h) {
        line(g, a - 7, b + 4, a, b - 5, '#ffcf74', 3)
        line(g, a, b - 5, a + 7, b + 4, '#ffcf74', 3)
      }
    }
    ring(g, x(tavern.x), y(tavern.y), 5, '#ffd991', 3)
  }
  for (let k = 0; k < 2; k++) {
    const color = k ? '#414c59' : '#788492'
    const avenue = full ? (k ? 1.8 : 2.8) : 2 * RX * scale + (k ? 0 : 3)
    const lane = full ? (k ? 1.1 : 1.6) : 2 * RY * scale + (k ? 0 : 3)
    for (let i = 0; i < COLS; i++)
      road(
        i * W,
        i === 2 || i === 3 ? parkBottom : parkTop,
        i * W,
        (ROWS - 1) * H,
        avenue,
        color,
      )
    for (let j = firstRow; j < ROWS; j++) {
      if (y(j * H) < -30 || y(j * H) > h + 30) continue
      road(
        0,
        j * H,
        besidePark(j) && j !== firstRow ? W : 4 * W,
        j * H,
        lane,
        color,
      )
    }
  }
  for (const [a, b, walk] of [
    [parkSouth, 3, false],
    [3, north, false],
    [north, south, true],
    [south, ROWS - 1, false],
  ]) {
    const u = diagonalX(a * H),
      v = diagonalX(b * H)
    road(
      u,
      a * H,
      v,
      b * H,
      full ? 3 : 2 * half * scale + 3,
      walk ? '#a7835b' : '#9ba6b3',
    )
    road(
      u,
      a * H,
      v,
      b * H,
      full ? 1.8 : 2 * half * scale,
      walk ? '#795c40' : '#414c59',
    )
  }
  if (full && game.room?.local) return railMap(g, game.room, x, y)
  if (!full) busMap(g, game, x, y)
  // A blue shield is an on-duty cruiser still following the traffic lights.
  if (!full)
    for (const c of game.traffic) {
      if (
        c.style !== 8 ||
        c.damage >= 100 ||
        Math.abs(p.x - c.x) > 1510 ||
        Math.abs(p.y - c.y) > 1510
      )
        continue
      const u = x(c.x),
        v = y(c.y)
      if (c.beacon) {
        const color = Math.floor(game.clock * 5) % 2 ? '#ff646b' : '#64caff'
        g.beginPath()
        g.arc(u, v, 11, 0, Math.PI * 2)
        g.lineWidth = 2
        g.strokeStyle = color
        g.stroke()
      }
      g.beginPath()
      g.moveTo(u - 7, v - 6)
      g.lineTo(u, v - 8)
      g.lineTo(u + 7, v - 6)
      g.lineTo(u + 7, v + 1)
      g.quadraticCurveTo(u + 6, v + 6, u, v + 9)
      g.quadraticCurveTo(u - 6, v + 6, u - 7, v + 1)
      g.closePath()
      g.lineWidth = 3
      g.strokeStyle = '#071426'
      g.stroke()
      g.fillStyle = '#78bdff'
      g.fill()
      box(g, u - 4, v - 3, 8, 3, '#16448d', 1)
    }
  if (game.match) return duoRadar(g, game, x, y, r)
  territoryMap(g, game, x, y, w, h, full)
  if (full) {
    g.save()
    g.textAlign = 'center'
    const caption = (str, u, v, color = '#f2f6f7', size = 13) => {
      g.font = '700 ' + size + 'px Barlow'
      g.lineWidth = 4
      g.strokeStyle = '#0b1521de'
      g.strokeText(str, u, v)
      g.fillStyle = color
      g.fillText(str, u, v)
    }
    for (const [text, u, v] of [
      ['CENTRAL PARK', 2800, -15300],
      ['Upper West Side', -2140, -9600],
      ['Upper East Side', 8750, -10100],
      ['Times Square', 1680, 3800],
      ['MIDTOWN', 6860, 8450],
      ['Chelsea', 270, 14200],
      ['Greenwich Village', 3350, 21000],
      ['East Village', 11200, 21300],
      ['SoHo', 4490, 25800],
      ['Lower East Side', 11350, 28200],
      ['Tribeca', 3440, 30800],
      ['Wall St', 5840, 36900],
      ['The Battery', 5100, 42300],
      ['DUMBO', 16700, 34100],
      ['BROOKLYN', 15800, 39500],
      ['Brooklyn Bridge', 10900, 36550],
      ['Hudson River', -4640, 22700],
      ['East River', 12150, 7060],
    ])
      caption(
        text,
        x(u),
        y(v),
        text.includes('River')
          ? '#8bbfd7'
          : text === 'Brooklyn Bridge'
            ? '#ffcd79'
            : '#eef7fc',
        13,
      )
    g.restore()
  }
  for (const place of places) {
    if (full && !['pier', 'station'].includes(place.kind)) continue
    const a = x(place.x),
      b = y(place.y)
    if (a < 0 || b < 0 || a > w || b > h) continue
    const radius = full ? 3.5 : 7
    const color =
      place.kind === 'pier'
        ? '#ffb341'
        : place.kind === 'station'
          ? '#54bbff'
          : '#58ffda'
    box(
      g,
      a - radius,
      b - radius,
      2 * radius,
      2 * radius,
      color,
      place.kind === 'station' ? radius : 1,
    )
  }
  ferryMap(g, game, x, y, full)
  const goal = game.findBay ? game.bayRoute.at(-1) : game.goal
  if (game.rival?.race) {
    ring(g, x(game.rival.x), y(game.rival.y), 7, '#ffb957', 4)
  }
  if (goal) {
    const path = game.findBay ? game.bayRoute : route(p, goal)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      line(
        g,
        x(a.x),
        y(a.y),
        x(b.x),
        y(b.y),
        targetColor(game) ?? (goal.taxi ? gold : mint),
        5,
      )
    }
    const a = x(goal.x),
      b = y(goal.y)
    g.save()
    g.translate(a, b)
    if (goal.way) {
      g.translate(0, full ? -12 : -14)
      pinShape(g, full ? 10 : 13)
      g.restore()
    } else {
      g.rotate(Math.PI / 4)
      box(g, -11, -11, 22, 22, '#11282f')
      box(g, -8, -8, 16, 16, targetColor(game) ?? (goal.taxi ? gold : mint))
      g.restore()
    }
  }
  if (!game.contract)
    for (const b of bays) {
      const u = x(b.x),
        v = y(b.y)
      if (u >= 0 && u <= w && v >= 0 && v <= h) wrench(g, u, v, full ? 6.6 : 12)
    }
  lightMap(g, game.contract, x, y, full)
  arcadeMap(g, game.contract, x, y, full)
  if (!game.contract) supplyMap(g, game, x, y, w, h, full)
  clashMap(g, game, x, y, w, h, full)
  sceneMap(g, game, x, y, w, h, full)
  pressMap(g, game, x, y, full)
  if (!game.contract) phoneMap(g, x, y, full)
  boostMap(g, game, x, y, w, h, full)
  if (!full) scoutMap(g, game, x, y, w, h)
  if (!full) filmMap(g, game, x, y)
  if (!game.contract) jumpMap(g, game, x, y, w, h, full)
  for (const unit of game.responders) {
    const u = x(unit.x),
      v = y(unit.y)
    box(g, u - 7, v - 7, 14, 14, '#101f2c', 5)
    box(g, u - 5, v - 1.6, 10, 3.2, '#74dfff')
    box(g, u - 1.6, v - 5, 3.2, 10, '#74dfff')
  }
  if (!game.contract) {
    for (const yard of yards) {
      const cab = game.parked.find((c) => c.cabId === yard.id)
      if (!cab && game.parked.some((c) => c.cargoId === yard.id)) continue
      const q = cab || yard.cab,
        u = x(q.x),
        v = y(q.y)
      if (u < 0 || u > w || v < 0 || v > h) continue
      box(g, u - 8, v - 6, 16, 12, '#07131f', 3)
      box(g, u - 6, v - 4, 7, 7, '#ffc465')
      box(g, u + 2, v - 2, 4, 5, '#ffc465')
      for (const d of [-4, 4]) box(g, u + d - 1, v + 3, 2, 2, '#ffc465')
    }
  }
  for (const c of game.parked) {
    if (c.precinct != null) impoundMap(g, c, x, y)
    else if (c.cargoId != null) {
      if (freeTruck(game) && c !== game.hitched) {
        const u = x(c.x),
          v = y(c.y)
        box(g, u - 5, v - 6, 10, 12, '#111a2b', 2)
        box(g, u - 3, v - 4, 6, 8, '#ffc465', 1)
      }
    } else if (c.cabId != null) continue
    else if (c.space != null) {
      ring(g, x(c.x), y(c.y), 9, '#041626', 5)
      ring(g, x(c.x), y(c.y), 9, '#5ffdd9', 2)
      box(g, x(c.x) - 4, y(c.y) - 4, 8, 8, '#5ffdd9', 2)
    } else if (p.onFoot) box(g, x(c.x) - 5, y(c.y) - 5, 10, 10, '#ffc25b', 2)
  }
  if (!full) searchMap(g, game, x, y, scale)
  patrolMap(g, game, x, y)
  crewMap(g, game, x, y)
  g.save()
  g.translate(x(p.x), y(p.y))
  g.rotate(p.a)
  g.lineWidth = 5
  g.strokeStyle = '#0a1524'
  g.fillStyle = 'white'
  const arrow = new Path2D('M0 -19L13 14L0 8L-13 14Z')
  g.stroke(arrow)
  g.fill(arrow)
  g.restore()
}
export class Renderer {
  constructor(canvas, city) {
    this.g = canvas.getContext('2d')
    this.city = city
    this.sprites = makeFleet(city.photos)
    this.lamps = makeLampPass()
    this.buildings = new Buildings(city)
    this.quality = new Quality()
    this.particles = new Particles()
    this.reset()
  }
  reset() {
    this.zoom = 1
    this.offsetX = 145 * Math.min(1, innerWidth / 1000)
    this.offsetY = 37
    this.kick = 0
    this.particles.clear()
  }
  draw(game, dt, viewport) {
    let g = this.g
    const p = game.p
    const width = viewport?.width ?? innerWidth,
      height = viewport?.height ?? innerHeight,
      dpr =
        Math.min(devicePixelRatio, viewport ? 1.25 : 1.65) *
        this.quality.scale(settings.quality)
    const w = Math.round(width * dpr),
      h = Math.round(height * dpr)
    if (g.canvas.width !== w || g.canvas.height !== h) {
      g.canvas.width = w
      g.canvas.height = h
    }
    this.buildings.canvas.hidden = !!game.room
    if (game.room) {
      if (insideGarage(game))
        drawLockup(g, game, this.city, courier, this.sprites)
      else if (game.room.local) railView(g, game, this.city, courier)
      else roomView(g, game, this.city, courier)
      return
    }
    const k = 1 - Math.exp(-4 * dt)
    // Keep the door, both drivers and the space around the cars in view.
    // Back off immediately as the player opens a gap or accelerates away.
    const closeup = game.dispute
      ? clamp(
          (132 -
            Math.hypot(game.dispute.car.x - p.x, game.dispute.car.y - p.y)) /
            65,
          0,
          1,
        ) * clamp((94 - p.speed) / 60, 0, 1)
      : 0
    this.zoom +=
      ((p.onFoot ? 1.65 + closeup * 0.7 : 1 + closeup * 0.85) -
        p.speed * 0.00049 +
        (p.deck
          ? -p.ground / cameraHeight(p)
          : Math.min(0.11, p.ground * 0.00031)) -
        this.zoom) *
      k
    // Nitro opens the view up quickly, then settles back in.
    this.kick +=
      ((p.boosting ? 0.055 : 0) - this.kick) * (1 - Math.exp(-5 * dt))
    const shake = game.shake * settings.shake
    const intro = game.playing ? 0 : 1
    this.offsetX +=
      (p.vx * 0.22 + 145 * intro * Math.min(1, width / 1000) - this.offsetX) * k
    this.offsetY += (p.vy * 0.22 - 48 + 85 * intro - this.offsetY) * k
    const venue = game.contract?.job.bout != null ? game.contract.job : null
    const z = venue
      ? Math.min(width / 253, height / 319)
      : (this.zoom - this.kick) *
        clamp(Math.min(width / 1410, height / 812), 0.68, 2.1)
    const x =
      (venue ? venue.x : p.x + this.offsetX) + (Math.random() - 0.5) * shake
    const y = venue
      ? venue.y - 4 + (Math.random() - 0.5) * shake
      : p.y -
        (p.deck ? lift(p, p.ground) : 0) +
        this.offsetY +
        (Math.random() - 0.5) * shake
    const scene = { x, y, w: width / z, h: height / z }
    const tilt =
      this.buildings.gl &&
      !this.buildings.gl.isContextLost() &&
      terrainView(scene, p)
    if (tilt && game.jump) tilt.ramp = raisedRamp(game)
    const view = tilt ? tilt.surface : scene
    if (tilt) {
      this.surface ??= document
        .createElement('canvas')
        .getContext('2d', { alpha: false })
      g = this.surface
      const tw = Math.min(3072, Math.ceil(w * 1.35)),
        th = Math.min(3072, Math.ceil(h * 1.64))
      if (g.canvas.width !== tw || g.canvas.height !== th) {
        g.canvas.width = tw
        g.canvas.height = th
      }
      g.setTransform(
        tw / view.w,
        0,
        0,
        th / view.h,
        tw / 2 - (view.x * tw) / view.w,
        th / 2 - (view.y * th) / view.h,
      )
    } else
      g.setTransform(
        dpr * z,
        0,
        0,
        dpr * z,
        w / 2 - x * dpr * z,
        h / 2 - y * dpr * z,
      )
    if (!beyond(view))
      this.city.draw(
        g,
        view,
        game.clock,
        game.contacts,
        game.runners,
        game.encounters.active?.pedestrian,
      )
    else this.city.signs.draw(g, view, game.clock)
    if (outside(view)) {
      g.save()
      g.beginPath()
      g.rect(
        view.x - view.w / 2 - 2,
        view.y - view.h / 2 - 2,
        view.w + 4,
        view.h + 4,
      )
      g.rect(-91, -23876, 4982, 31652)
      g.clip('evenodd')
      drawIsland(g, view, game.clock, this.city, p, game.crosswalks)
      riverTraffic(g, view, game)
      this.city.walkways.draw(
        g,
        view,
        game.clock,
        game.contacts,
        game.runners,
        'island',
        game.crosswalks,
        game.encounters.active?.pedestrian,
      )
      this.city.walkways.impacts(g, game.clock, game.contacts, false)
      g.restore()
    }
    const crossingView = crossing(view, p)
    crossingView?.shadow(g)
    if (game.ferry) drawFerry(g, game, this.city.walkways)
    else if (p.boat) drawBoat(g, game)
    const goal = game.findBay ? game.bayRoute.at(-1) : game.goal
    drawPresses(g, game, view, this.sprites)
    arcadeMarks(g, game)
    if (game.contract?.job.chapter === 1) switchSigns(g, game)
    if (game.contract?.job.turf != null) raceGrid(g, game.contract.job)
    entrances(g, view, game.clock)
    if (!game.contract) {
      localPits(g, game, view, this.city.walkways)
      serviceMarks(g, view, game.clock)
      precinctMarks(g, game, view, this.city.walkways)
      if (game.towed && !game.towed.deck && goal?.service) {
        const bay = atBay(game.towed)
        const target = bay || goal
        if (
          Math.hypot(game.towed.x - target.x, game.towed.y - target.y) < 210
        ) {
          ring(g, target.x, target.y, 62, bay ? mint : gold, 2)
        }
      }
      paintStops(g, view, yards)
      booths(g, view, game)
      supplyMarks(g, view, game)
      jumpMarks(g, game, view)
      reelMarks(g, game, view)
    }
    for (const t of game.tracks)
      if (!t.deck) line(g, t.x, t.y, t.x2, t.y2, '#0405118a', 3)
    const patrols = game.patrols
    const blocks = [game.blockade, game.peer?.blockade].filter(Boolean)
    for (const block of blocks)
      if (!block.deck) blockPaint(g, block, game.clock)
    for (const b of game.bursts) if (!b.deck) scorch(g, b, game.clock - b.at)
    const waiting =
      freeTruck(game) && !game.hitched ? nearestCargo(game, 154) : null
    const cargo = game.hitched || waiting
    const cars = [
      ...game.traffic,
      ...game.parked,
      ...patrols,
      ...game.responders,
      ...game.departing,
    ].filter(
      (c) =>
        c !== cargo &&
        Math.abs(c.x - view.x) < view.w / 2 + 175 &&
        Math.abs(c.y - view.y) < view.h / 2 + 175,
    )
    if (game.boostRun) cars.push(...game.boostRun.hunters)
    if (
      game.rival &&
      !game.rival.onFoot &&
      !game.match?.passenger &&
      Math.abs(game.rival.x - view.x) < view.w / 2 + 175 &&
      Math.abs(game.rival.y - view.y) < view.h / 2 + 175
    )
      cars.push(game.rival)
    if (game.tail) cars.push(...game.tail.cars)
    if (game.support) cars.push(game.support.car)
    for (const c of cars)
      if (!c.deck && (!c.parked || c.indicator))
        this.lamps(g, c, this.sprites[c.style].front)
    if (
      p.damage < 100 &&
      !p.deck &&
      !p.boat &&
      !p.onFoot &&
      p.air < 15 &&
      !p.bridge
    )
      this.lamps(g, p, this.sprites[p.style].front * 1.05)
    const smoke = this.particles
    for (const c of [p, ...patrols])
      smoke.emit(c, dt, weather.wet, settings.quality === 'low' ? 0.5 : 1)
    if (game.sparks.length > (this.sparks ?? 0) + 8) {
      const s = game.sparks.at(-1)
      if (!p.deck) smoke.burst(s.x, s.y)
    }
    this.sparks = game.sparks.length
    smoke.update(dt)
    const trailer = game.contract?.trailer || cargo
    const guidePin = waiting || (game.contract?.trailer && !game.contract.step)
    const paintLoad = (layer) =>
      drawTrailer(
        layer,
        trailer,
        trailer.cargoId ?? game.contract.job.freight,
        p,
        guidePin,
      )
    const freeBay = game.hitched && !game.findBay && goal?.yardBay
    if (freeBay) freightBay(g, { trailer, job: { bay: deliveryBay(trailer) } })
    const docking =
      game.contract?.trailer &&
      game.contract.step === game.contract.job.steps.length - 1
    if (docking) freightBay(g, game.contract)
    if (
      goal &&
      !game.match?.roam &&
      goal.breakdown == null &&
      !game.ferry?.ride &&
      !guidePin &&
      (!(docking || freeBay) || Math.hypot(p.x - goal.x, p.y - goal.y) > 175)
    )
      guide(g, game.findBay ? game.bayRoute : route(p, goal), targetColor(game))
    for (const c of cars)
      if (!c.deck && (!c.bridge || c.under))
        car(g, c, game.clock, this.sprites, this.city.signs)
    if (trailer && !trailer.deck && !trailer.bridge) paintLoad(g)
    if (trailer?.under) paintLoad(g)
    if (waiting && readyToHitch(p, waiting)) {
      const pin = offset(waiting, 35)
      ring(g, pin.x, pin.y, 12, mint, 2)
    }
    if (drivingTow(game) && p.under) towBar(g, game)
    if (!p.onFoot && p.under)
      car(g, p, game.clock, this.sprites, this.city.signs)
    for (const c of patrols)
      if (c.officer?.under)
        officer(g, c.officer, this.city.walkways, game.clock)
    const ally = game.partner?.onFoot ? game.partner : null
    if (ally?.under) drawPartner(g, game, this.city.walkways)
    drawBridges(g, view, p, this.city.park.surface)
    if (trailer?.bridge && !trailer.under) paintLoad(g)
    drawVisitors(g, game.visitors, view)
    if (p.damage < 100 && !p.onFoot && p.bridge && !p.under && p.air < 15)
      this.lamps(g, p, this.sprites[p.style].front * 1.05)
    for (const c of cars)
      if (c.bridge && !c.under)
        car(g, c, game.clock, this.sprites, this.city.signs)
    for (const c of patrols)
      if (c.officer && !c.officer.deck && !c.officer.under)
        officer(g, c.officer, this.city.walkways, game.clock)
    crewsOnScene(g, game, this.city.walkways)
    if (game.contract?.job.turf != null) raceMark(g, game)
    if (game.rescue?.kind === 'fire') fireMarker(g, game)
    else if (game.rescue?.kind === 'patrol') {
      if (!game.rescue.car.deck) patrolMarker(g, game)
    } else if (game.rescue) rescueMarker(g, game, this.city.walkways)
    if (game.tail || game.support)
      for (const c of cars)
        if (
          !c.deck &&
          (game.tail?.cars.includes(c) ||
            c === game.support?.car ||
            c === game.support?.mark)
        )
          driverMark(g, game, c)
    busStops(g, game, this.city.walkways)
    if (game.taxi || game.departure) taxiStop(g, game, this.city.walkways)
    if (game.boostRun) {
      boostMark(g, game)
      for (const c of game.boostRun.hunters)
        if (!c.deck && c !== game.support?.mark) hunterMark(g, c, game.clock)
    }
    if (goal?.way) pin(g, goal, game.clock)
    if (
      !goal?.way &&
      !(game.contract?.overtime && !game.contract.step) &&
      !(game.contract?.job.chapter === 1 && game.contract.step < 6) &&
      !guidePin &&
      !docking &&
      !freeBay &&
      game.contract?.job.turf == null &&
      !game.rescue &&
      !game.boostRun &&
      !game.encounters.active &&
      goal &&
      goal.breakdown == null &&
      !goal.moving &&
      !(game.match?.relay && exchange(game)) &&
      !goal.deck &&
      !goal.service &&
      !goal.ferry &&
      !goal.shuttle &&
      !goal.taxi &&
      !goal.supply
    )
      marker(
        g,
        goal,
        game.clock,
        game.contract
          ? game.contract.step === game.contract.job.steps.length - 1
          : game.stop === game.total - 1,
        game.stop > 0 || !!game.contract?.trace,
      )
    if (drivingTow(game) && !p.under && !p.deck) towBar(g, game)
    if (venue) arena(g, game, this.city.walkways)
    if (game.match?.street) streetMarks(g, game, cars, this.city.walkways)
    if (!p.deck && p.onFoot) salvageMarks(g, game, cars)
    if (!p.deck && p.onFoot)
      courier(
        g,
        p,
        game.clock,
        rideAvailable(game) ? game.rival : game.targetCar,
        this.city.walkways,
        footActive(game, 'cloak'),
      )
    else if (!p.deck && !p.boat && !p.under && tilt) {
      g.save()
      // The chassis rises in WebGL. Keep its shadow on the pavement and
      // let it soften and drift away as the tires leave the road.
      const clearance = Math.min(p.air, 80)
      if (clearance) {
        g.save()
        g.translate(clearance * 0.36, clearance * 0.32)
        g.globalAlpha = 1 - clearance * 0.005
        g.shadowColor = '#020514'
        g.shadowBlur = clearance * 0.22
      }
      g.translate(p.x, p.y)
      g.rotate(p.a)
      box(g, -11, -24, 24, 51, '#020514bb', 6)
      if (clearance) {
        g.restore()
        g.translate(p.x, p.y)
        g.rotate(p.a)
      }
      const reflection = Math.max(0, 1 - clearance / 36)
      if (p.beacon) flash(g, game.clock)
      if (p.style === wrecker) amber(g, game.clock)
      glow(g, 0, 2, 37, '#e82416', 0.33 * reflection)
      for (const d of [-1, 1]) {
        glow(
          g,
          d * 7,
          24,
          16,
          '#ff1111',
          (p.braking ? 0.85 : 0.45) * reflection,
        )
        if (p.boosting) {
          glow(g, d * 6, 28, 25, '#009aff')
          line(g, d * 6, 22, d * 6, 44, '#96edff', 2)
        }
      }
      g.restore()
      fumes(g, p, game.clock)
    } else if (!p.deck && !p.boat && !p.under)
      car(g, p, game.clock, this.sprites, this.city.signs)
    if (game.contract?.ghost)
      playback(
        g,
        game,
        (q) => car(g, q, game.clock, this.sprites, this.city.signs),
        (q) => courier(g, q, game.clock, null, this.city.walkways),
      )
    if (game.match) {
      for (const c of game.match.passenger ? [p] : [p, game.rival])
        if (!c.deck) {
          if (!c.onFoot) ring(g, c.x, c.y, 31, c.driverColor, 2.4)
          if (game.match.owner?.p === c)
            ring(g, c.x, c.y, 38 + 3 * Math.sin(game.clock * 6), '#fff', 3)
        }
    }
    if (!p.deck && (!p.under || p.onFoot)) {
      powerEffects(g, game)
      passEffect(g, game)
      if (game.search?.until) sprayEffect(g, game)
    }
    for (const c of cars)
      if (c.curb?.trip) drawCurbDriver(g, c, this.city.walkways, game.runners)
    if (!game.encounters.active?.aid) people(g, game, this.city.walkways)
    if (ally && !ally.under && !ally.deck)
      drawPartner(g, game, this.city.walkways)
    if (game.fight || game.clash) rivals(g, game, this.city.walkways)
    else if (p.onFoot) freeSwing(g, game)
    fireFX(g, game, cars, false)
    if (game.encounters.active?.aid) people(g, game, this.city.walkways)
    smoke.draw(g, view)
    if (p.landing > 0) {
      const f = 1 - p.landing / 0.27
      g.save()
      g.translate(p.x, p.y)
      g.rotate(p.a)
      g.globalAlpha = (1 - f) * 0.5
      for (const side of [-1, 1])
        for (let i = 0; i < 7; i++)
          glow(
            g,
            side * (9 + f * (9 + i * 3)),
            14 + f * (10 + i * 8),
            8 + f * 10,
            '#b6b9b8',
            0.15 * (1 - f),
          )
      g.restore()
    }
    if (p.air > 4 && !tilt) {
      g.save()
      g.translate(p.x + 42, p.y - 0.62 * p.air)
      box(g, 0, -13, 95, 25, '#0b1524e0', 5)
      g.font = 'bold italic 15px Barlow'
      g.fillStyle = mint
      g.fillText('AIR  ' + (p.air / 9).toFixed(1) + ' m', 8, 5)
      g.restore()
    }
    crossingView?.draw(g, this.city, (layer) => {
      for (const block of blocks)
        if (block.deck)
          crossingView.actor(layer, block, () =>
            blockPaint(layer, block, game.clock),
          )
      for (const b of game.bursts)
        if (b.deck)
          crossingView.actor(layer, b, () =>
            scorch(layer, b, game.clock - b.at),
          )
      if (drivingTow(game) && p.deck)
        crossingView.actor(layer, p, () => towBar(layer, game))
      if (trailer?.deck)
        crossingView.actor(layer, trailer, () => paintLoad(layer))
      for (const t of game.tracks)
        if (t.deck)
          crossingView.actor(layer, t, () =>
            line(layer, t.x, t.y, t.x2, t.y2, '#0405118a', 3),
          )
      for (const c of cars)
        if (c.deck)
          crossingView.actor(layer, c, () => {
            if (!c.parked || c.indicator)
              this.lamps(layer, c, this.sprites[c.style].front)
            car(layer, c, game.clock, this.sprites, this.city.signs)
            if (
              game.tail?.cars.includes(c) ||
              c === game.support?.car ||
              c === game.support?.mark
            )
              driverMark(layer, game, c)
          })
      for (const c of patrols)
        if (c.officer?.deck)
          crossingView.actor(layer, c.officer, () =>
            officer(layer, c.officer, this.city.walkways, game.clock),
          )
      if (ally?.deck)
        crossingView.actor(layer, ally, () =>
          drawPartner(layer, game, this.city.walkways),
        )
      if (game.rescue?.kind === 'patrol' && game.rescue.car.deck)
        crossingView.actor(layer, game.rescue.car, () =>
          patrolMarker(layer, game),
        )
      if (goal?.deck && !goal.moving) {
        const finish = goal
        crossingView.actor(layer, finish, () =>
          game.contract?.job.chapter === 2
            ? speedLine(layer, game)
            : marker(layer, finish, game.clock, true, false),
        )
      }
      if (game.match?.street && game.rival.deck && game.rival.onFoot)
        crossingView.actor(layer, game.rival, () =>
          courier(layer, game.rival, game.clock, null, this.city.walkways),
        )
      if (p.deck)
        crossingView.actor(layer, p, () => {
          if (p.onFoot) {
            courier(
              layer,
              p,
              game.clock,
              game.targetCar,
              this.city.walkways,
              footActive(game, 'cloak'),
            )
            powerEffects(layer, game)
          } else {
            if (p.damage < 100)
              this.lamps(layer, p, this.sprites[p.style].front * 1.05)
            car(layer, p, game.clock, this.sprites, this.city.signs)
            powerEffects(layer, game)
          }
        })
      if (
        p.deck ||
        game.bursts.some((b) => b.deck) ||
        cars.some((c) => c.deck && c.blaze)
      )
        fireFX(layer, game, cars, crossingView)
    })
    this.city.walkways.impacts(g, game.clock, game.contacts, true)
    for (const s of game.sparks)
      line(g, s.x, s.y, s.x + s.vx * 0.036, s.y + s.vy * 0.036, '#ffe9a4', 1.6)
    this.buildings.draw(
      tilt || scene,
      p,
      game.clock,
      g.canvas,
      bodyFor(this.sprites, p),
      this.g.canvas,
      weather,
      {
        effects: this.quality.effects(settings.quality),
        rush: Math.max(0, this.kick / 0.055) * settings.shake,
      },
    )
    if (tilt) {
      // The WebGL surface is underneath this transparent guidance layer.
      g = this.g
      g.resetTransform()
      g.clearRect(0, 0, w, h)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!tilt) {
      const shade = g.createRadialGradient(
        width * 0.5,
        height * 0.49,
        height * 0.22,
        width * 0.5,
        height * 0.5,
        Math.hypot(width, height) * 0.58,
      )
      shade.addColorStop(0, '#05061600')
      shade.addColorStop(0.7, '#02051632')
      shade.addColorStop(1, '#020416be')
      box(g, 0, 0, width, height, shade)
    }
    drawRain(g, {
      x,
      y,
      z,
      width,
      height,
      time: weather.time,
      rain: weather.rain,
      calm: !settings.shake,
    })
    if (game.peer?.airUnit)
      airPatrol(g, game, scene, z, width, height, tilt, game.peer.airUnit)
    if (game.airUnit) airPatrol(g, game, scene, z, width, height, tilt)
    if (goal) {
      const vx = (goal.x - x) * z,
        vy = (goal.y - y) * z
      const factor = Math.max(
        Math.abs(vx) / (width / 2 - 52),
        Math.abs(vy) / (height / 2 - 90),
      )
      if (factor > 1) {
        const ax = clamp(width / 2 + vx / factor, 56, width - 56),
          ay = clamp(height / 2 + vy / factor, 85, height - 96)
        g.save()
        g.translate(ax, ay)
        g.rotate(Math.atan2(vx, -vy))
        box(g, -17, -17, 34, 34, '#061923e8', 17)
        ring(g, 0, 0, 16, targetColor(game) ?? (goal.taxi ? gold : mint), 1.4)
        g.fillStyle = targetColor(game) ?? (goal.taxi ? gold : mint)
        g.fill(new Path2D('M0 -10 L8 7 L0 3 L-8 7Z'))
        g.restore()
      }
    }
  }
}
