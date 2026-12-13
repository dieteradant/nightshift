import { stations, docks } from './places.js'
import { parkStops } from './park.js'
import { earn } from './score.js'

// Keys survive changes to the order in which the album is displayed.
function street(key, name, x, y, dx, dy, hint) {
  return {
    key,
    name,
    start: { name, x, y, a: Math.atan2(dx, -dy), kind: 'search' },
    x: x + dx,
    y: y + dy,
    hint,
  }
}
function room(key, id, x, y, hint, subway = false) {
  const place = subway ? stations[id] : stations[id].entry
  return {
    key,
    name: place.name,
    start: place,
    place,
    x,
    y,
    hint: 'Enter ' + (subway ? 'the subway' : 'the building') + ' · ' + hint,
  }
}
function offshore(key, id, range) {
  const d = docks[id]
  return {
    key,
    name: d.name,
    start: d,
    boat: true,
    x: d.boat.x + range * d.dir,
    y: d.y,
    hint: 'Board the boat · straight out from the pier',
  }
}
function park(key, id, dx, dy, hint) {
  const { name, x, y } = parkStops[id]
  return street(key, name, x, y, dx, dy, hint)
}
const gate = (x, y, label, radius = 105) => ({
  x,
  y,
  label,
  direct: true,
  radius,
})
const heading = (x, y, a = 0) => ({ x, y, a })
export const cuts = [
  {
    area: 'Midtown',
    name: 'Neon Loop',
    pay: 1800,
    seconds: 40,
    brief:
      'Drive a lap around Sixth and Seventh. Brake for each left turn. Finish where you started.',
    start: heading(3622, 350),
    steps: [
      gate(3600, -1400, 'Left on 53rd'),
      gate(2400, -1400, 'Left on Seventh'),
      gate(2400, 700, 'Left on 50th'),
      gate(3600, 700, 'Left on Sixth'),
      gate(3622, 350, 'Cross the line', 76),
    ],
    reels: [
      room('booth', 0, 62, 4, 'between the booths'),
      street(
        'eighth',
        'Eighth Avenue',
        1095,
        2240,
        0,
        -184,
        'Walk north along the west sidewalk',
      ),
      room('track', 0, -126, 48, 'below the left bench', true),
      street(
        'fifth',
        'Fifth Avenue',
        4693,
        1010,
        0,
        180,
        'Walk south along the west sidewalk',
      ),
      room('lobby', 2, -60, -58, 'by the reception desk'),
      room('penn', 3, -58, 10, 'left of the center aisle'),
    ],
  },
  {
    area: 'Uptown',
    name: 'Park Dash',
    pay: 1600,
    seconds: 24,
    brief:
      'Sprint south on Columbus. Turn back at the far tape and finish on the same sidewalk. Hold Shift to run.',
    start: { ...heading(103, -8300, Math.PI), foot: true },
    steps: [
      gate(103, -7970, 'South on Columbus', 28),
      gate(103, -7670, 'Turn back north', 28),
      gate(103, -8150, 'Sprint north', 28),
    ].map((q) => ({ ...q, foot: true })),
    reels: [
      park('tavern', 1, 0, -78, 'Walk north past the tavern'),
      park('water', 0, 0, 82, 'Walk south near the reservoir'),
      park('hill', 3, 81, 0, 'Walk east on Harlem Hill'),
      room('piano', 1, -61, 78, 'by the left sofa'),
      street(
        'west',
        'Central Park West',
        1095,
        -13720,
        0,
        -182,
        'Walk north beside the avenue',
      ),
      street(
        'columbus',
        'Columbus Avenue',
        -103,
        -16400,
        0,
        -200,
        'Walk north on the west sidewalk',
      ),
    ],
  },
  {
    area: 'Downtown',
    name: 'Market Run',
    pay: 2400,
    seconds: 32,
    brief:
      'Wind through the Lower East Side. Follow Orchard south, turn east on Delancey and cross the final camera at 35 mph or more.',
    start: heading(11300, 25351, Math.atan2(-1199, -180)),
    steps: [
      gate(10101, 25531, 'Left on Orchard', 90),
      gate(10200, 26380, 'Left on Delancey', 90),
      { ...gate(11350, 26224, 'Finish at 35+ mph', 85), mph: 35 },
    ],
    reels: [
      room('canvas', 7, 63, -74, 'above the center bench'),
      room('vinyl', 8, -50, -67, 'beside the record crates'),
      room('noodles', 9, 62, 58, 'near the right booths'),
      room('civic', 10, -59, 68, 'left of the center bench'),
      room('exchange', 12, 61, -59, 'right of the bar'),
      room('ferry', 13, 126, 49, 'below the right bench', true),
    ],
  },
  {
    area: 'Waterfront',
    name: 'Wake Line',
    pay: 2500,
    seconds: 29,
    brief:
      'Weave through the buoys on the East River. Pass beneath the Brooklyn Bridge and finish off the Seaport.',
    start: { ...heading(10975, 33000, Math.PI), boat: true },
    steps: [
      gate(10800, 33600, 'First buoy'),
      gate(10975, 34500, 'Under the bridge'),
      gate(10650, 35400, 'Bear west'),
      gate(11100, 36500, 'Swing east'),
      gate(10450, 37500, 'Finish off Seaport'),
    ].map((q) => ({ ...q, boat: true, radius: 150 })),
    reels: [
      offshore('westpier', 0, 305),
      offshore('chelsea', 1, 380),
      offshore('northcove', 3, 360),
      offshore('seaport', 5, 425),
      offshore('dumbo', 10, 310),
      offshore('heights', 11, 365),
    ],
  },
].map((c, cut) => ({ ...c, cut }))
export const reels = cuts.flatMap((c) => c.reels)
export function unlocked(album, i) {
  return (
    Number.isInteger(i) &&
    !!cuts[i] &&
    cuts[i].reels.every((q) => album.found.includes(q.key))
  )
}
export function archive(data) {
  const found = reels
    .filter((q) => Array.isArray(data?.found) && data.found.includes(q.key))
    .map((q) => q.key)
  const best = cuts.map((job, i) => {
    const rec = data?.best?.[i]
    if (
      !rec ||
      !unlocked({ found }, i) ||
      !Number.isInteger(rec.elapsed) ||
      rec.elapsed < 1 ||
      rec.elapsed > job.seconds * 100 ||
      !validTrack(job, rec, job.steps.length, rec.elapsed / 100, true)
    )
      return null
    return {
      elapsed: rec.elapsed,
      splits: [...rec.splits],
      frames: [...rec.frames],
    }
  })
  return { found, best }
}
export function visibleReel(g, q) {
  if (g.ferry?.ride || g.contract || !g.album || g.album.found.includes(q.key))
    return false
  if (g.room) return !g.room.to && g.room.place === q.place
  return !q.place && !g.p.deck
}
export function collectReel(g) {
  if (!g.vitals.health || g.clock < g.resetUntil || (!g.p.onFoot && !g.p.boat))
    return
  const p = g.room?.actor ?? g.p
  for (const q of reels) {
    if (
      !!q.boat !== !!g.p.boat ||
      Math.abs(q.x - p.x) > 64 ||
      !visibleReel(g, q) ||
      Math.hypot(p.x - q.x, p.y - q.y) > (q.boat ? 58 : 21)
    )
      continue
    g.album.found.push(q.key)
    const i = cuts.findIndex((c) => c.reels.includes(q))
    const complete = unlocked(g.album, i)
    const prize = complete ? 750 : 150
    earn(g, prize, 'Lost reel')
    g.onEvent(
      complete ? 'delivery' : 'pickup',
      complete
        ? cuts[i].name + ' unlocked · V'
        : 'Lost reel  ' +
            g.album.found.length +
            ' / ' +
            reels.length +
            ' · $' +
            prize +
            ' · V',
    )
    return
  }
}

// A fixed 10 Hz trace in world coordinates. Interpolate angle across
// the ±π seam. Playback never creates a collidable car or pedestrian.
function sample(frames, p) {
  frames.push(
    Math.round(p.x),
    Math.round(p.y),
    Math.round(Math.atan2(Math.sin(p.a), Math.cos(p.a)) * 1000),
    Math.round(p.air || 0),
  )
}
export function startTrack(run, p) {
  run.trace = { frames: [], splits: [] }
  sample(run.trace.frames, p)
}
export function recordPosition(run, p) {
  if (run.time + 1e-8 >= run.trace.frames.length / 40)
    sample(run.trace.frames, p)
}
export function split(run, p) {
  const t = Math.max(1, Math.round(run.time * 100))
  run.trace.splits.push(t)
  if (run.trace.splits.length === run.job.steps.length) {
    // Use the last slot for the exact finish, even between sample ticks.
    if (run.trace.frames.length / 4 === Math.ceil(t / 10) + 1)
      run.trace.frames.length -= 4
    sample(run.trace.frames, p)
  }
  if (run.ghost) return t - run.ghost.splits[run.step]
}
export function validTrack(job, rec, step, time, finished = false) {
  const f = rec?.frames,
    s = rec?.splits
  const n = finished
    ? Math.ceil(rec.elapsed / 10)
    : Math.floor(time * 10 + 1e-7)
  if (
    !Array.isArray(f) ||
    f.length !== (n + 1) * 4 ||
    !Array.isArray(s) ||
    s.length !== step ||
    !s.every(
      (t, i) =>
        Number.isInteger(t) &&
        t > (s[i - 1] ?? 0) &&
        t <= Math.round(time * 100),
    ) ||
    (finished && s.at(-1) !== rec.elapsed)
  )
    return false
  for (let i = 0; i < f.length; i += 4) {
    const x = f[i],
      y = f[i + 1],
      a = f[i + 2],
      h = f[i + 3]
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      !Number.isInteger(a) ||
      !Number.isInteger(h) ||
      Math.abs(a) > 3142 ||
      h < 0 ||
      h > 2000 ||
      Math.hypot(
        x - (i ? f[i - 4] : job.start.x),
        y - (i ? f[i - 3] : job.start.y),
      ) > (i ? 75 : 2)
    )
      return false
  }
  // Recorded gates must be close to the track at their reported split.
  // Allow for up to one sample of travel when a save falls between ticks.
  for (const [j, t] of s.entries()) {
    const gate = job.steps[j]
    const slot = Math.min(n, Math.round(t / 10)) * 4
    if (
      !gate ||
      Math.hypot(f[slot] - gate.x, f[slot + 1] - gate.y) > gate.radius + 68
    )
      return false
  }
  return true
}
export function ghostAt(run) {
  const rec = run?.ghost
  if (!rec || run.time * 100 > rec.elapsed) return
  const f = rec.frames,
    i = Math.min(f.length - 8, Math.floor(run.time * 10) * 4)
  const duration = Math.min(0.1, rec.elapsed / 100 - i / 40)
  const t = Math.min(1, (run.time - i / 40) / duration)
  const mix = (k) => f[i + k] + (f[i + k + 4] - f[i + k]) * t
  const delta = (f[i + 6] - f[i + 2]) / 1000
  return {
    x: mix(0),
    y: mix(1),
    a: f[i + 2] / 1000 + Math.atan2(Math.sin(delta), Math.cos(delta)) * t,
    air: mix(3),
    stride: run.time * 85,
    style: 9,
    finish: 5,
    speed: Math.hypot(f[i + 4] - f[i], f[i + 5] - f[i + 1]) / duration,
  }
}
export function settleCut(file, run) {
  const { job, result, trace } = run,
    old = file.album.best[job.cut]
  result.record = !old || result.elapsed < old.elapsed
  if (result.record)
    file.album.best[job.cut] = { elapsed: result.elapsed, ...trace }
  result.reward = old ? Math.ceil(job.pay / 2) : job.pay
  file.cash += result.reward
}
