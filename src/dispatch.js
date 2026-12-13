import {
  stages,
  arcadeRecords,
  readyStage,
  startOvertime,
  overtimeGoal,
  overtimeTick,
  settleOvertime,
} from './overtime.js'
import { jumpRecords } from './jumps.js'
import {
  loads,
  hauler,
  trailerAtStart,
  loadingLane,
  freightTick,
  settleLoad,
} from './freight.js'
import {
  archive,
  cuts,
  unlocked,
  startTrack,
  recordPosition,
  split,
  settleCut,
} from './reels.js'
import {
  chapters,
  readyChapter,
  records,
  startLights,
  lightTarget,
  lightTick,
  settleChapter,
  timeLeft,
} from './lights.js'
import { phones, unlockedPhone, choosing, firstFinale } from './phones.js'
import { lockup } from './lockup.js'
import { award, scorecard } from './score.js'
import { availableEpisode, episodes, settleEpisode } from './radio.js'
import { bouts, settleBout } from './bouts.js'
import { goodwill, offend } from './reputation.js'
import { ledger } from './models.js'
import { standings, settleRace, raceTick } from './turf.js'
import { clearPatrols } from './pursuit.js'
import { along, span, station } from './island.js'
import { stations, sights, docks } from './places.js'
import { parkStops } from './park.js'
import { clearArrival } from './park-life.js'

export const crews = [
  {
    name: 'Flywheel',
    color: '#ffac57',
    territory: 'Uptown',
    mark: 'M1 22 12 3h7L8 22Zm11 0L23 3h7L19 22Zm11 0 7-12v12Z',
  },
  {
    name: 'Night Wire',
    color: '#c29aff',
    territory: 'Midtown',
    mark: 'M0 13h6L12 2l4 14 4-9 4 6h7v4h-9l-2-3-5 11-5-13-2 5H0Z',
  },
  {
    name: 'Breakwater',
    color: '#55dfff',
    territory: 'East River',
    mark: 'M1 6 8 2l8 4 8-4 7 4v5l-7-4-8 4-8-4-7 4Zm0 10 7-4 8 4 8-4 7 4v5l-7-4-8 4-8-4-7 4Z',
  },
]

const gate = (x, y, label, radius = 85) => ({ x, y, label, radius })
const buoy = (x, y, label) => ({ ...gate(x, y, label, 145), boat: true })
const launch = (x, y, a) => ({ x, y, a, boat: true })
const target = (style, x, y) => ({
  style,
  x,
  y,
  a: style === 8 ? Math.PI : 0,
  parked: true,
  speed: 0,
  marked: true,
})
const recovery = (car) => ({
  car,
  start: { x: car.x - 25, y: car.y, a: 0, foot: true },
})
export const contracts = [
  {
    name: 'Seventh Heaven',
    area: 'West 57th Street',
    pay: 800,
    seconds: 25,
    brief:
      'Film a jump over Seventh Avenue. Hold throttle and nitro straight ahead, clear two meters and land on your wheels.',
    start: sights.find((s) => s.name === 'West 57th St · Jump'),
    steps: [
      {
        ...gate(2290, -4242, 'Nitro • Jump 2 m', 370),
        height: 2,
        direct: true,
      },
      { label: 'Land the car', land: true },
    ],
  },
  {
    name: 'Neon Circuit',
    area: 'Times Square',
    pay: 1650,
    seconds: 60,
    brief:
      'Run three sides of the Midtown circuit. Turn left at Eighth, then left again at 51st. Finish with fewer than three hard impacts.',
    start: { x: 3300, y: -1376, a: -Math.PI / 2 },
    hits: 3,
    steps: [
      gate(2400, -1400, 'West on 53rd'),
      gate(1200, -1400, 'Left on Eighth', 135),
      gate(1200, 0, 'Left on 51st', 135),
      gate(2400, 0, 'Pass Seventh Avenue'),
      gate(3600, 0, 'Finish at Sixth'),
    ],
  },
  {
    name: 'Flight School',
    area: 'Harlem Hill',
    pay: 3000,
    seconds: 25,
    brief:
      'Boost off Harlem Hill and clear twelve meters. Release the throttle in the air and set the handbrake on landing. Stop inside the target zone.',
    start: parkStops[3],
    steps: [
      {
        ...gate(2710, -22625, 'Nitro • Jump 12 m', 680),
        height: 12,
        direct: true,
      },
      { label: 'Land on the hill', land: true },
      {
        ...gate(3260, -22470, 'Brake in the zone', 450),
        stop: true,
        direct: true,
      },
    ],
  },
  {
    name: 'Yellow Ticket',
    area: 'Eighth Avenue',
    pay: 850,
    seconds: 40,
    brief:
      'Take the marked taxi with F. Drive north along Eighth Avenue and bring it to a stop at the drop. Keep the same car.',
    ...recovery(target(0, 1222, 1720)),
    steps: [
      { label: 'F • Take the marked taxi', take: true },
      gate(1222, 700, 'Drive north on Eighth'),
      { ...gate(1222, -700, 'Stop at 52nd Street', 145), stop: true },
    ],
  },
  {
    name: 'The Late Edition',
    area: 'Times Square → Wall Street',
    pay: 1800,
    seconds: 110,
    brief:
      'Enter Broadway Diner, then leave with the film. Take the subway from Times Square to Wall St. Exit the station and enter Exchange Lounge. Use F at doors.',
    start: { ...stations[0].entry, foot: true },
    steps: [
      {
        ...stations[0].entry,
        label: 'Enter Broadway Diner',
        inside: stations[0].entry,
      },
      {
        ...stations[0],
        label: 'Enter Times Square station',
        inside: stations[0],
      },
      { label: 'Ride to Wall St', train: stations[12] },
      {
        ...stations[12].entry,
        label: 'Enter Exchange Lounge',
        inside: stations[12].entry,
      },
    ],
  },
  {
    name: 'Dead Air',
    area: 'Fifth Avenue',
    pay: 3200,
    seconds: 95,
    brief:
      'Take the marked police cruiser. Head south and keep patrols over 50 m away for five seconds to shake them. Stop by Fifth and 50th with no heat.',
    ...recovery(target(8, 4800, -4200)),
    steps: [
      { label: 'F • Take the cruiser', take: true, heat: 2 },
      { ...gate(4800, 530, 'South • Lose patrols'), escape: true },
      {
        ...gate(4800, 530, 'Stop by Fifth and 50th', 160),
        stop: true,
        clean: true,
      },
    ],
  },
  {
    name: 'Low Tide',
    area: 'East River',
    pay: 900,
    seconds: 35,
    brief:
      'Pilot the boat north through three gates. Pass between the bridge towers. Hold throttle and boost to cut your time.',
    start: launch(10975, 37300, 0),
    steps: [
      buoy(10975, 36400, 'Pass the first buoy'),
      buoy(10975, 34500, 'Under Brooklyn Bridge'),
      buoy(10975, 33600, 'Clear the span'),
    ],
  },
  {
    name: 'Two Towers',
    area: 'Brooklyn Bridge',
    pay: 1950,
    seconds: 34,
    brief:
      'Beat the amber pace car to Brooklyn. Stay on the bridge deck and pass through the openings in both stone towers. Use nitro on clear stretches.',
    start: along(span, 110, 54),
    race: true,
    steps: [
      {
        ...along(span, span.len - 170, 54),
        label: 'Beat the pace car',
        radius: 120,
      },
    ],
  },
  {
    name: 'The Long Wake',
    area: 'DUMBO → Brooklyn Heights',
    pay: 3500,
    seconds: 70,
    brief:
      'Pass under the bridge, swing west toward the Seaport, then cross back to Brooklyn. Slow down at the amber pier and press F to dock.',
    start: launch(10975, 33400, Math.PI),
    steps: [
      buoy(10975, 34600, 'Thread the towers'),
      buoy(10600, 35900, 'Turn toward the Seaport'),
      buoy(9550, 37150, 'Round the west buoy'),
      buoy(11100, 38500, 'Cross the channel'),
      {
        ...docks[11].boat,
        boat: true,
        label: 'F • Dock at Brooklyn Heights',
        dock: docks[11],
      },
    ],
  },
]

export const upgrades = [
  {
    id: 'nitro',
    name: 'High-flow tank',
    info: 'Nitro lasts 50% longer',
    price: 1200,
  },
  {
    id: 'brakes',
    name: 'Track brakes',
    info: 'Handbrake grips 35% harder',
    price: 1500,
  },
  {
    id: 'turbo',
    name: 'Turbo kit',
    info: '15% faster acceleration',
    price: 2500,
  },
]
const amount = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0)
export function profile(data) {
  return records(
    {
      cash: amount(data?.cash),
      radio: scorecard(data?.radio, amount(data?.cash)),
      album: archive(data?.album),
      jumps: jumpRecords(data?.jumps),
      arcade: arcadeRecords(data?.arcade),
      salvage: ledger(data?.salvage),
      freight: loads.map((j, i) => {
        const t = amount(data?.freight?.[i])
        return t <= j.seconds * 100 ? t : 0
      }),
      lockup: lockup(data?.lockup),
      turf: standings(data?.turf),
      sales: crews.map((_, i) => amount(data?.sales?.[i])),
      grudges: crews.map((_, i) =>
        amount(data?.trust?.[i]) ? 0 : Math.min(3, amount(data?.grudges?.[i])),
      ),
      endings: phones.slice(firstFinale).flatMap((job) =>
        job.offers.map((_, side) => {
          const t = amount(data?.endings?.[job.team * 2 + side])
          return t <= job.seconds * 100 ? t : 0
        }),
      ),
      phones: phones.slice(0, firstFinale).map((job, i) => {
        const t = amount(data?.phones?.[i])
        return t <= job.seconds * 100 ? t : 0
      }),
      bouts: bouts.map((job, i) => {
        const t = amount(data?.bouts?.[i])
        return t <= job.seconds * 100 ? t : 0
      }),
      trust: crews.map((_, i) => Math.min(6, amount(data?.trust?.[i]))),
      best: contracts.map((_, i) => amount(data?.best?.[i])),
      garage: upgrades
        .filter(
          (u) => Array.isArray(data?.garage) && data.garage.includes(u.id),
        )
        .map((u) => u.id),
    },
    data?.lights,
  )
}
export function buy(file, id) {
  const part = upgrades.find((u) => u.id === id)
  if (!part || file.garage.includes(id) || file.cash < part.price) return false
  file.cash -= part.price
  file.garage.push(id)
  return true
}
export function locked(file, i) {
  if (!contracts[i]) return true
  const tier = i % 3
  return (
    tier > 0 && (!file.best[i - 1] || file.trust[Math.floor(i / 3)] < tier * 2)
  )
}
export function begin(game, file, i) {
  if (game.contract || locked(file, i)) return false
  return launchJob(game, file, i, contracts[i])
}
export function beginEpisode(game, file, i) {
  if (game.contract || !availableEpisode(file, i)) return false
  return launchJob(game, file, i * 3, episodes[i])
}
export function beginPhone(game, file, id) {
  if (game.contract || !unlockedPhone(file, id)) return false
  const job = phones[id]
  return launchJob(game, file, job.team * 3, job)
}
export function beginFreight(game, file, id) {
  if (game.contract || !Number.isInteger(id) || !loads[id]) return false
  const job = loads[id]
  launchJob(game, file, 0, job)
  game.p.style = hauler
  game.contract.trailer = trailerAtStart(job)
  game.contract.dwell = 0
  return true
}
export function beginCut(game, file, id) {
  if (game.contract || !unlocked(file.album, id)) return false
  launchJob(game, file, 0, cuts[id])
  game.album = file.album
  game.contract.ghost = file.album.best[id]
  startTrack(game.contract, game.p)
  return true
}
export function beginOvertime(game, file, id) {
  if (game.contract || !readyStage(file, id)) return false
  launchJob(game, file, 0, stages[id])
  startOvertime(game)
  return true
}
export function beginChapter(game, file, id) {
  if (game.contract || !readyChapter(file, id)) return false
  launchJob(game, file, id * 3, chapters[id])
  startLights(game)
  return true
}
function launchJob(game, file, i, job) {
  const { start } = job
  game.contract = { i, job, step: 0, time: 0, hits: 0, started: false }
  game.relocate(start, !!start.foot)
  game.money = file.cash
  game.parts = file.garage
  if (start.boat) Object.assign(game.p, { boat: true, throttle: 0 })
  // Close the circuit lanes for the event. Cross traffic still passes.
  if (job.hits) {
    game.traffic = game.traffic.filter((c) =>
      job.episode === 0
        ? c.vertical
          ? c.axis !== 3600
          : c.axis !== -4200
        : c.vertical
          ? c.axis !== 1200
          : ![0, -1400].includes(c.axis),
    )
  }
  if (job.car) {
    game.traffic = game.traffic.filter(
      (c) => Math.hypot(c.x - job.car.x, c.y - job.car.y) > 80,
    )
    game.parked.push({ ...job.car })
  }
  if (job.freight != null) {
    const t = trailerAtStart(job)
    game.traffic = game.traffic.filter(
      (c) =>
        !loadingLane(job, c) &&
        Math.hypot(c.x - start.x, c.y - start.y) > 105 &&
        Math.hypot(c.x - t.x, c.y - t.y) > 95,
    )
  }
  if (job.hits || job.car || job.freight != null) {
    const live = new Set(game.traffic)
    for (const lane of game.lanes.values())
      for (let j = lane.length - 1; j >= 0; j--)
        if (!live.has(lane[j])) lane.splice(j, 1)
  }
  if (job.race)
    game.rival = { ...along(span, 110, 26), style: 0, speed: 0, race: true }
  clearArrival(game.visitors, game.p)
  return true
}
export function task(game) {
  if (game.contract.overtime) return overtimeGoal(game.contract)
  if (game.contract.lights) return lightTarget(game.contract)
  const { job, step } = game.contract
  return job.steps[step]
}
export function targetPoint(game) {
  const step = task(game)
  if (game.room || !step) return null
  if (game.contract.trailer && !game.contract.step) return game.contract.trailer
  if (step.take) return game.parked.find((c) => c.marked) || null
  return Number.isFinite(step.x) ? step : null
}
export function endContract(game, reason) {
  const run = game.contract
  if (!run || run.result) return
  run.result = {
    success: !reason,
    reason,
    elapsed: Math.max(1, Math.round(run.time * 100)),
  }
  game.onEvent(reason ? 'busted' : 'delivery', reason || 'Job complete')
}
export function settle(file, run) {
  const result = run.result
  if (!result || result.paid) return
  result.paid = true
  if (!result.success) {
    file.radio.multiplier = 1
    return
  }
  pay(file, run)
  Object.assign(result, award(file.radio, result.reward))
}
// The choice screen and the final receipt use the same replay rules.
export function jobTerms(job, best) {
  return {
    reward: best ? Math.ceil(job.pay / 2) : job.pay,
    trust: !best && job.deal !== 1 ? 2 : 1,
  }
}
function pay(file, run) {
  const result = run.result
  if (run.trailer) return settleLoad(file, run)
  if (run.trace) return settleCut(file, run)
  if (run.overtime) return settleOvertime(file, run)
  if (run.lights) return settleChapter(file, run)
  if (run.job.episode != null) return settleEpisode(file, run)
  if (run.job.bout != null) return settleBout(file, run)
  if (run.job.turf != null) return settleRace(file, run)
  const { i, job } = run,
    crew = job.client ?? Math.floor(i / 3),
    rival = job.rival ?? (crew + 1) % 3
  const records =
    job.ending != null
      ? file.endings
      : job.phone != null
        ? file.phones
        : file.best
  const key = job.ending ?? job.phone ?? i
  const { reward, trust } = jobTerms(job, records[key])
  result.record = !records[key] || result.elapsed < records[key]
  if (result.record) records[key] = result.elapsed
  result.reward = reward
  file.cash += reward
  result.gain = goodwill(file, crew, trust)
  result.loss = offend(file, rival)
}
export function tickContract(game, dt) {
  const run = game.contract
  if (!run || run.result || choosing(run)) return
  const { job } = run,
    p = game.p
  run.started = true
  run.time += dt
  if (game.resetUntil > game.clock)
    return endContract(game, 'Caught by the patrol')
  if (!game.vitals.health) return endContract(game, 'Driver injured')
  if (p.damage >= 100)
    return endContract(game, 'Engine disabled by crash damage')
  if (timeLeft(run) <= 0) return endContract(game, 'Time ran out')
  if (run.trailer) {
    if (freightTick(game, dt)) endContract(game)
    return
  }
  if (run.overtime) {
    const reason = overtimeTick(game, dt)
    if (reason !== undefined) endContract(game, reason)
    return
  }
  if (run.lights) {
    const reason = lightTick(game, dt)
    if (reason !== undefined) endContract(game, reason)
    return
  }
  if (run.trace) recordPosition(run, p)
  if (job.hits && run.hits >= job.hits)
    return endContract(game, 'Too many impacts')
  if (job.car && run.step && (!p.marked || p.onFoot))
    return endContract(game, 'Vehicle abandoned')
  const s = task(game)
  if (job.car?.style === 8 && run.step && game.heat) {
    const clear =
      game.police.length &&
      game.police.every((c) => Math.hypot(c.x - p.x, c.y - p.y) > 450)
    run.clear = clear ? (run.clear || 0) + dt : 0
    if (run.clear >= 5) {
      clearPatrols(game)
      run.clear = 0
      game.onEvent('clear', 'Patrols lost')
    }
  }
  if (job.turf != null) {
    const reason = raceTick(game, dt)
    if (reason) return endContract(game, reason)
  }
  let reached = false
  if (job.race) {
    const t = 110 + Math.max(0, run.time - 0.8) * 269
    Object.assign(game.rival, along(span, t, 26), { speed: 269 })
    if (t >= span.len - 170)
      return endContract(game, 'The pace car finished first')
    reached = !p.onFoot && p.deck && station(p) >= span.len - 170
  } else if (s.inside) {
    reached = game.room?.place === s.inside
    if (reached && s.spot)
      reached =
        Math.hypot(game.room.actor.x - s.spot.x, game.room.actor.y - s.spot.y) <
        24
  } else if (s.train) reached = game.room?.place === s.train && !game.room.to
  else if (s.dock)
    reached = p.onFoot && Math.hypot(p.x - s.dock.x, p.y - s.dock.y) < 70
  else if (s.foot)
    reached =
      !game.room && p.onFoot && Math.hypot(p.x - s.x, p.y - s.y) < s.radius
  else if (s.take) {
    reached = p.marked
    if (reached && s.heat) {
      game.heat = s.heat
      game.cooldown = 12
    }
  } else if (s.escape) reached = !game.heat
  else if (s.land) reached = !p.air && p.landing > 0
  else if (!game.room && !p.onFoot && !!s.boat === !!p.boat) {
    reached = Math.hypot(p.x - s.x, p.y - s.y) < s.radius
    if (job.turf != null && p.deck) reached = false
    if (s.mph) reached = reached && p.speed >= s.mph * 4 && !p.air
    if (s.height) reached = reached && p.air >= s.height * 9
    if (s.stop) reached = reached && p.speed < 15 && !p.air
    if (s.clean) reached = reached && !game.heat
  }
  if (s.hold) {
    run.hold = reached && p.speed < 5 ? (run.hold || 0) + dt : 0
    if (run.hold < s.hold) return
    run.hold = 0
  }
  if (!reached) return
  if (run.trace) {
    const delta = split(run, p)
    if (run.ghost) run.delta = { time: run.time, delta }
  }
  if (run.step === job.steps.length - 1) return endContract(game)
  run.step++
  game.onEvent('checkpoint', task(game).label)
}
