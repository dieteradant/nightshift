import { random } from './random.js'

// Closed circuits in sidewalk coordinates. The two sides of the steps meet
// behind the audience. The paths around the south plaza skirt the kiosk.
const circuits = [
  [
    [-310, 11],
    [-344, 65],
    [-305, 170],
    [-272, 258],
    [-248, 342],
    [-260, 438],
    [-200, 512],
    [-128, 507],
    [-134, 436],
    [-136, 336],
    [-135, 205],
    [-131, 80],
    [-136, 13],
    [-166, 10],
    [-216, 10],
    [-275, 10],
  ],
  [
    [-427, 35],
    [-383, 132],
    [-352, 265],
    [-309, 401],
    [-280, 512],
    [-184, 519],
    [-244, 458],
    [-261, 354],
    [-292, 245],
    [-329, 116],
    [-399, 27],
  ],
  [
    [-132, 38],
    [-135, 188],
    [-135, 382],
    [-136, 522],
    [-161, 501],
    [-196, 363],
    [-232, 191],
    [-251, 40],
    [-211, 29],
  ],
  [
    [129, 25],
    [133, 217],
    [136, 391],
    [143, 520],
    [197, 511],
    [191, 391],
    [176, 263],
    [151, 114],
  ],
  [
    [131, 22],
    [143, 148],
    [192, 206],
    [202, 312],
    [225, 425],
    [246, 512],
    [302, 500],
    [289, 393],
    [248, 270],
    [219, 164],
    [202, 45],
  ],
  [
    [191, 38],
    [221, 103],
    [263, 189],
    [301, 317],
    [347, 458],
    [377, 521],
    [440, 502],
    [403, 371],
    [363, 251],
    [322, 114],
    [277, 35],
  ],
  [
    [139, 41],
    [180, 105],
    [200, 166],
    [229, 258],
    [251, 346],
    [291, 441],
    [275, 487],
    [224, 398],
    [181, 289],
    [156, 232],
    [168, 146],
    [182, 58],
  ],
  [
    [-399, 36],
    [-362, 98],
    [-318, 220],
    [-215, 241],
    [-165, 307],
    [-184, 331],
    [-263, 311],
    [-354, 244],
    [-390, 153],
  ],
]

// Sample a periodic Catmull-Rom spline by distance so people maintain their
// stride through the turns and the camera can revisit a block at any time.
function path(points) {
  const at = (i) => points[(i + points.length) % points.length]
  const line = []
  let length = 0
  for (let k = 0; k < points.length; k++) {
    const a = at(k - 1),
      b = at(k),
      c = at(k + 1),
      d = at(k + 2)
    for (let i = 0; i < 32; i++) {
      const t = i / 32
      const [x, y] = b.map(
        (v, j) =>
          v +
          0.5 *
            t *
            (c[j] -
              a[j] +
              t *
                (2 * a[j] -
                  5 * v +
                  4 * c[j] -
                  d[j] +
                  t * (3 * v - a[j] - 3 * c[j] + d[j]))),
      )
      const prev = line.at(-1)
      if (prev) length += Math.hypot(x - prev.x, y - prev.y)
      line.push({ x, y, length })
    }
  }
  length += Math.hypot(line[0].x - line.at(-1).x, line[0].y - line.at(-1).y)
  line.push({ ...line[0], length })
  return (distance) => {
    const s = ((distance % length) + length) % length
    let lo = 0,
      hi = line.length - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (line[m].length <= s) lo = m
      else hi = m
    }
    const a = line[lo],
      b = line[hi],
      t = (s - a.length) / (b.length - a.length)
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.x - a.x, a.y - b.y),
    }
  }
}
const paths = circuits.map(path)
const routes = [[0, 0, 1, 7], [2], [3], [4, 6], [5]]
const groups = [121, 66, 55, 92, 76].map((count, row) => {
  const rng = random(6758 + row)
  return Array.from({ length: count }, (_, i) => ({
    id: row * 550 + i * 3,
    follow: paths[routes[row][i % routes[row].length]],
    start: rng() * 3030,
    dir: rng() > 0.5 ? 1 : -1,
    speed: 9 + rng() * 10,
    shift: (rng() - 0.5) * (row === 0 ? 23 : 14),
    pause: rng() < 0.32,
    phase: rng() * Math.PI * 2,
    size: rng() < 0.27 ? 2 : 1,
  }))
})
export function plazaCrowd(row, time, draw) {
  const walkers = []
  for (const group of groups[row]) {
    const { speed, dir, phase, id } = group
    // Some visitors slow to a near stop, others pass at a steady pace.
    const wave = time * 0.42 + phase
    const pacing = group.pause
      ? time * 0.62 + 1.45 * Math.sin(wave)
      : time + 0.21 * Math.sin(wave)
    const distance = group.start + dir * speed * pacing
    const progress = speed * pacing
    for (let k = 0; k < group.size; k++) {
      const p = group.follow(distance - 3 * k * dir)
      // Narrow the files between the curb and the red stairs.
      const clearance = Math.max(
        0,
        Math.min(
          1,
          (p.y - 6) / 26,
          (541 - p.y) / 26,
          row === 0 ? 0.18 + Math.max(0, p.y - 22) / 18 : 1,
        ),
      )
      const side =
        clearance *
        (group.shift + Math.sin(wave + k) * 1.6 + dir * (4.4 + k * 7.6))
      const angle = p.angle + (dir < 0 ? Math.PI : 0)
      walkers.push({
        x: p.x + side * Math.cos(p.angle),
        y: p.y + side * Math.sin(p.angle),
        angle,
        progress,
        id: id + k,
        dx: 0,
        dy: 0,
      })
    }
  }
  // Let passers-by give one another room without storing frame-dependent
  // state or pushing people off the curb in dense groups.
  for (let i = 0; i < walkers.length; i++) {
    const a = walkers[i]
    for (let j = 0; j < i; j++) {
      const b = walkers[j],
        dx = a.x - b.x,
        dy = a.y - b.y
      const squared = dx * dx + dy * dy
      if (squared >= 81) continue
      const push = 0.5 * (9 / Math.sqrt(squared + 0.75) - 1)
      a.dx += dx * push
      a.dy += dy * push
      b.dx -= dx * push
      b.dy -= dy * push
    }
  }
  for (const p of walkers) {
    const push = 3 / Math.sqrt(9 + p.dx * p.dx + p.dy * p.dy)
    draw(p.x + push * p.dx, p.y + push * p.dy, p.angle, p.progress, p.id)
  }
}

// The aerial's own spectators, flags and performers. Each frame has been
// registered to the pavement. Feather the margins into the full block and
// dissolve the last two frames into the lead-in to avoid a backwards loop.
export function crowdLoop(sheet, steps) {
  const w = steps ? 400 : 240,
    h = 480
  const frame = document.createElement('canvas')
  frame.width = w
  frame.height = h
  const g = frame.getContext('2d')
  const mask = document.createElement('canvas')
  mask.width = w
  mask.height = h
  const m = mask.getContext('2d')
  for (const vertical of [true, false]) {
    const gradient = m.createLinearGradient(
      0,
      0,
      vertical ? 0 : w,
      vertical ? h : 0,
    )
    for (const [t, color] of [
      [0, '#0000'],
      [0.04, '#000'],
      [0.96, '#000'],
      [1, '#0000'],
    ])
      gradient.addColorStop(t, color)
    m.fillStyle = gradient
    m.fillRect(0, 0, w, h)
    m.globalCompositeOperation = 'destination-in'
  }
  function layer(index, alpha) {
    g.globalAlpha = alpha
    g.drawImage(
      sheet,
      (index % 4) * 640 + (steps ? 0 : 400),
      Math.floor(index / 4) * 480,
      w,
      h,
      0,
      0,
      w,
      h,
    )
  }
  return (ctx, time) => {
    const phase = ((time * (steps ? 4.7 : 4.15) + 4) % 10) + 2
    const index = Math.floor(phase)
    g.globalCompositeOperation = 'source-over'
    layer(index, 1)
    layer(index + 1, phase - index)
    if (phase >= 10) {
      const mix = (phase - 10) / 2
      layer(
        index - 10,
        (mix * (1 - phase + index)) / (1 - mix * (phase - index)),
      )
      layer(index - 9, mix * (phase - index))
    }
    g.globalCompositeOperation = 'destination-in'
    g.globalAlpha = 1
    g.drawImage(mask, 0, 0)
    ctx.drawImage(frame, steps ? -490 : 90, steps ? 0 : 36)
  }
}
