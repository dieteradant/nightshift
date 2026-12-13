import { goodwill, offend } from './reputation.js'
import { enterCar, sameLevel } from './access.js'
// Gates follow the game grid and surveyed intersection centres downtown.
// The order is also the save format for district ownership and best times.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const heading = (a, b) => Math.atan2(b.x - a.x, a.y - b.y)
const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})
export const crewStyle = [5, 3, 6]
function course(name, owner, trust, pay, pace, bounds, points) {
  const path = points.map(([x, y, label]) => ({
    x,
    y,
    label,
    direct: true,
    radius: trust ? 90 : 116,
  }))
  const start = path[0]
  const a = heading(start, path[1])
  const launch = (side) => ({
    x: start.x + side * Math.cos(a),
    y: start.y + side * Math.sin(a),
    a,
  })
  const steps = path.slice(1)
  const last = steps.at(-1)
  last.radius = 42
  const lengths = [0]
  for (let i = 1; i < path.length; i++)
    lengths.push(lengths[i - 1] + distance(path[i - 1], path[i]))
  const line = racingLine([launch(-17), ...steps], pace)
  return {
    name,
    owner,
    trust,
    pay,
    pace,
    bounds,
    start: launch(17),
    pit: launch(trust ? 35 : 63),
    steps,
    path,
    lengths,
    line,
    length: lengths.at(-1),
    seconds: Math.ceil(lengths.at(-1) / 60 + 15),
  }
}

// A distance table lets the opponent brake before a corner, turn smoothly,
// then accelerate out, independent of the number of samples in a bend.
function racingLine(path, pace) {
  const samples = []
  function add(q, limit = pace) {
    const prev = samples.at(-1)
    const length = prev ? prev.s + distance(prev, q) : 0
    samples.push({ x: q.x, y: q.y, s: length, limit })
  }
  add(path[0])
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1],
      b = path[i],
      c = path[i + 1]
    const inset = Math.min(68, distance(a, b) * 0.4, distance(b, c) * 0.4)
    const from = mix(b, a, inset / distance(a, b)),
      to = mix(b, c, inset / distance(b, c))
    const limit = Math.min(
      pace,
      106 + 105 * Math.max(0, Math.cos(heading(a, b) - heading(b, c))),
    )
    for (let k = 0; k <= 14; k++) {
      const t = k / 14
      add(mix(mix(from, b, t), mix(b, to, t), t), limit)
    }
  }
  add(path.at(-1))
  return samples
}

export const districts = [
  course(
    'Upper West Side',
    0,
    0,
    850,
    219,
    [-2750, -22500, 1450, -7100],
    [
      [0, -17850],
      [0, -16100, 'South on Columbus'],
      [0, -14700, 'Left on W 72nd'],
      [1200, -14700, 'Left on Park West'],
      [1200, -16540, 'Finish north'],
    ],
  ),
  course(
    'Hell’s Kitchen',
    0,
    0,
    800,
    221,
    [-3450, -5500, 1430, 7250],
    [
      [1200, 5250],
      [1200, 3500, 'North on Eighth'],
      [1200, 2100, 'Left on W 48th'],
      [0, 2100, 'Right on Ninth'],
      [0, 320, 'Finish north'],
    ],
  ),
  course(
    'Times Square',
    1,
    0,
    900,
    236,
    [1470, -4550, 5150, 7200],
    [
      [3600, 4550],
      [3600, 2800, 'North on Sixth'],
      [3600, 1400, 'Left on W 49th'],
      [2400, 1400, 'Right on Seventh'],
      [2400, 0, 'Left on W 51st'],
      [1300, 0, 'Finish west'],
    ],
  ),
  course(
    'Lower East Side',
    1,
    2,
    1400,
    252,
    [8780, 23800, 11900, 29400],
    [
      [11300, 25351],
      [10101, 25531, 'Left on Orchard'],
      [10189, 26282, 'Cross Delancey'],
      [10200, 26380, 'Left on Delancey'],
      [11350, 26224, 'Finish east'],
    ],
  ),
  course(
    'Seaport',
    2,
    2,
    1600,
    271,
    [6000, 34300, 8440, 38950],
    [
      [7454, 37987],
      [7689, 37173, 'Left on Wall'],
      [7416, 37107, 'Right on Pearl'],
      [7459, 36743, 'Left on Pine'],
      [6810, 36638, 'Finish west'],
    ],
  ),
  course(
    'DUMBO',
    2,
    2,
    1500,
    265,
    [13250, 33100, 17000, 36200],
    [
      [16050, 34257],
      [14796, 34972, 'Cross Adams'],
      [14438, 35179, 'Right on Washington'],
      [14089, 34357, 'Left on Water'],
      [13718, 34569, 'Right on Main'],
      [13590, 34295, 'Finish north'],
    ],
  ),
]
export function standings(saved) {
  const crew = (n) => [0, 1, 2].includes(n)
  return {
    owners: districts.map((d, i) =>
      crew(saved?.owners?.[i]) ? saved.owners[i] : d.owner,
    ),
    records: districts.map((d, i) => {
      const t = saved?.records?.[i]
      return Number.isInteger(t) && t > 0 && t <= d.seconds * 100 ? t : 0
    }),
    crowns: [0, 1, 2].map((i) => saved?.crowns?.[i] === true),
  }
}
export function localDistrict(p) {
  if (p.boat || p.deck) return -1
  return districts.findIndex(
    ({ bounds: [left, top, right, bottom] }) =>
      p.x >= left && p.x <= right && p.y >= top && p.y <= bottom,
  )
}
export function colorTraffic(c, turf) {
  if (c.crew == null || !turf) return
  const id = localDistrict(c)
  if (id >= 0) c.crew = turf.owners[id]
}
export function applyControl(g, turf) {
  g.turf = turf
  for (const c of g.traffic) colorTraffic(c, turf)
}
export const fee = (file, id) =>
  Math.round(districts[id].pay * (file.turf.records[id] ? 0.5 : 1))
export function eligible(file, id, team) {
  return (
    Number.isInteger(id) &&
    !!districts[id] &&
    [0, 1, 2].includes(team) &&
    file.turf.owners[id] !== team &&
    file.trust[team] >= districts[id].trust
  )
}
export function raceJob(id, team) {
  const course = districts[id]
  return {
    ...course,
    turf: id,
    team,
    brief:
      'Beat the district driver through every gate in order. Accelerate to start. Leaving your car forfeits the race.',
  }
}
export function beginRace(game, file, id, team) {
  if (game.contract || !eligible(file, id, team)) return false
  const job = raceJob(id, team)
  game.contract = {
    job,
    i: team * 3,
    step: 0,
    time: 0,
    hits: 0,
    started: false,
  }
  game.relocate(job.start, false)
  game.money = file.cash
  game.parts = file.garage
  game.p.style = crewStyle[team]
  game.p.crew = team
  const rival = file.turf.owners[id]
  game.rival = {
    ...job.line[0],
    a: job.start.a,
    crew: rival,
    style: crewStyle[rival],
    speed: 0,
    braking: false,
  }
  applyControl(game, file.turf)
  game.traffic = game.traffic.filter((c) => {
    if (distance(c, job.start) > 170) return true
    if (c.lane?.includes(c)) c.lane.splice(c.lane.indexOf(c), 1)
    return false
  })
  return true
}
function lineAt(line, s) {
  let i = 1
  while (i < line.length - 1 && line[i].s < s) i++
  const a = line[i - 1],
    b = line[i]
  return { ...mix(a, b, (s - a.s) / (b.s - a.s)), a: heading(a, b) }
}
export function restoreRacer(job, owner, c) {
  if (
    !c ||
    !Number.isFinite(c.s) ||
    c.s < 0 ||
    c.s >= job.line.at(-1).s ||
    !Number.isFinite(c.speed) ||
    c.speed < 0 ||
    c.speed > job.pace ||
    c.crew !== owner
  )
    return
  return {
    ...lineAt(job.line, c.s),
    s: c.s,
    crew: owner,
    speed: c.speed,
    style: crewStyle[owner],
    braking: !!c.braking,
  }
}
export function leadMeters(g) {
  const { job, step } = g.contract
  const a = job.path[step],
    b = job.steps[step],
    p = g.p
  const along =
    ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / distance(a, b)
  const progress =
    job.lengths[step] + Math.max(0, Math.min(distance(a, b), along))
  return Math.round(
    ((progress / job.length - g.rival.s / job.line.at(-1).s) * job.length) / 9,
  )
}
export function raceTick(g, dt) {
  const { job, time } = g.contract
  const c = g.rival,
    p = g.p
  if (p.onFoot || p.boat || p.crew !== job.team) return 'Car abandoned'
  if (time < 0.26) return
  const forward = Math.sin(c.a),
    right = Math.cos(c.a)
  let speed = job.pace
  for (const q of job.line) {
    const gap = q.s - c.s
    if (gap < 0) continue
    if (gap > 220) break
    speed = Math.min(speed, Math.sqrt(q.limit * q.limit + 2 * 272 * gap))
  }
  // Let the player defend a lead and let cross traffic clear the racing line.
  function follow(o, player) {
    const dx = o.x - c.x,
      dy = o.y - c.y
    const ahead = dx * forward - dy * right
    if (ahead > 0 && ahead < 135 && Math.abs(dx * right + dy * forward) < 21)
      speed = Math.min(speed, Math.max(player ? 0 : 80, (ahead - 46) * 6))
  }
  if (!p.deck && p.air < 12) follow(p, true)
  for (const other of g.traffic) {
    if (
      Math.abs(other.x - c.x) > 150 ||
      Math.abs(other.y - c.y) > 150 ||
      other.deck
    )
      continue
    if (Math.abs(Math.cos(other.a - c.a)) < 0.5 && other.speed > 15)
      follow(other)
  }
  c.braking = speed < c.speed - 1
  c.speed = Math.min(c.speed + 200 * dt, speed)
  c.s += c.speed * dt
  if (c.s >= job.line.at(-1).s - 42) return 'The district driver finished first'
  Object.assign(c, lineAt(job.line, c.s))
  if (!p.deck && p.air < 12 && distance(c, p) < 32) {
    const dot = (p.x - c.x) * forward - (p.y - c.y) * right
    if (dot < 0 && p.speed > c.speed && Math.cos(p.a - c.a) > 0.4) {
      g.strike(p.x, p.y, p.speed - c.speed, false, true)
      const ratio = Math.max(0, c.speed - 4) / p.speed
      p.vx *= ratio
      p.vy *= ratio
      p.speed *= ratio
    }
  }
}
export function settleRace(file, run) {
  const { job, result: r } = run
  const { turf: id, team } = job
  const t = file.turf
  const prior = t.owners[id]
  r.rival = prior
  r.record = !t.records[id] || r.elapsed < t.records[id]
  r.reward = fee(file, id)
  r.gain = goodwill(file, team, t.records[id] ? 1 : 2)
  r.loss = offend(file, prior)
  if (r.record) t.records[id] = r.elapsed
  t.owners[id] = team
  if (!t.crowns[team] && t.owners.every((o) => o === team)) {
    t.crowns[team] = true
    r.crown = true
    r.reward += 3000
  }
  file.cash += r.reward
}

export function pitStatus(g) {
  if (
    g.contract ||
    g.room ||
    g.p.boat ||
    g.p.deck ||
    g.boostRun ||
    g.shuttle ||
    g.taxi ||
    g.rescue ||
    g.getaway
  )
    return
  const id = localDistrict(g.p)
  if (id < 0 || distance(g.p, districts[id].pit) > 76) return
  const team = g.turf.owners[id]
  const remaining = Math.ceil((g.pitReady[id] || 0) - g.clock)
  if (g.heat || g.clock < g.resetUntil) return 'Lose the police'
  if (g.p.onFoot && g.trust[team] < 4) return 'Car at 4 trust'
  if (g.trust[team] < 2) return 'Needs 2 trust'
  if (remaining > 0) return 'Ready in ' + remaining + 's'
  if (g.p.onFoot) {
    const q = districts[id].pit
    const blocked = [g.traffic, g.parked, g.police, g.responders].some((list) =>
      list.some(
        (c) => c.crewLoan == null && distance(q, c) < 53 && sameLevel(q, c),
      ),
    )
    return blocked ? 'Pit occupied' : 'loan'
  }
  if (!g.p.damage && g.p.boost >= 100) return 'Ready to drive'
  if (g.p.speed > 12 || g.p.air) return 'Stop for service'
  return 'repair'
}
export function offerCar(g) {
  if (!g.p.onFoot || pitStatus(g) !== 'loan') return
  const id = localDistrict(g.p),
    team = g.turf.owners[id],
    q = districts[id].pit
  return { ...q, style: crewStyle[team], crewLoan: team, parked: true }
}
export function borrowCar(g, car) {
  // One loan at a time. Return the previous car when a crew lends another.
  g.parked = g.parked.filter((c) => c.crewLoan == null)
  enterCar(g, car)
  g.pitReady[localDistrict(car)] = g.clock + 90
  g.playing = true
  g.onEvent('pickup', 'Crew car · Full tank')
}
export function crewService(g, dt) {
  if (g.contract) return
  if (pitStatus(g) !== 'repair') {
    g.pitHold = 0
    return
  }
  g.pitHold += dt
  if (g.pitHold < 1.2) return
  const id = localDistrict(g.p)
  g.pitReady[id] = g.clock + 90
  g.pitHold = 0
  g.p.boost = 100
  g.p.blaze = null
  g.p.damage = Math.max(
    0,
    g.p.damage - (g.trust[g.turf.owners[id]] >= 4 ? 50 : 25),
  )
  g.onEvent('pickup', 'Crew service · Nitro and repairs')
}
