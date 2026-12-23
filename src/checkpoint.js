import { mergeLength, restoreParking, validDeparture } from './parking.js'
import { restoreFootPower } from './foot-powers.js'
import { locateBroadway } from './broadway-traffic.js'
import { saveGridRoute, restoreGridRoute } from './midtown.js'
import { loadClash } from './clashes.js'
import { shoulderWidth } from './make-way.js'
import { loadJump } from './jumps.js'
import { savePartner, loadPartner } from './partner.js'
import { savePatrol, restorePatrol } from './traffic-patrol.js'
import { restoreBlock, maxHeat } from './roadblock.js'
import { restorePresses } from './press.js'
import { restorePrecinct } from './precincts.js'
import { restoreTow } from './tow.js'
import { restoreYards } from './yards.js'
import { loads, validLoad, hauler } from './freight.js'
import { restoreLocal } from './rail.js'
import { saveCrosswalks, restoreCrosswalks } from './crosswalks.js'
import { restoreFerry } from './ferry.js'
import { loadSearch } from './search.js'
import { saveDispute, restoreDispute } from './roadside.js'
import { validClaim } from './reclaim.js'
import { cuts, unlocked, validTrack } from './reels.js'
import { chapters, readyChapter, validLights } from './lights.js'
import {
  readyStage,
  stages,
  saveOvertime,
  restoreOvertime,
} from './overtime.js'
import { validPower } from './powers.js'
import { phones, unlockedPhone, phoneJob } from './phones.js'
import { saveDrivers, loadDrivers } from './crew-drive.js'
import { restoreBypass, saveBypass } from './bypass.js'
import { saveRide, restoreRide } from './cab-rides.js'
import { atStop, restoreBus, restoreLocalBus } from './shuttle.js'
import { garages, garageRoom, syncCars } from './lockup.js'
import { episodes, availableEpisode } from './radio.js'
import { bouts, restoreFight } from './bouts.js'
import { saveScenes, loadScenes } from './encounters.js'
import { models, atlas } from './models.js'
import {
  applyControl,
  districts,
  eligible,
  raceJob,
  restoreRacer,
} from './turf.js'
import { soak } from './fire.js'
import { calls, offers, transferTime } from './medic.js'
import { validVitals } from './recovery.js'
import { raids, destination, ownerOf } from './boost.js'
import { getaways } from './pursuit.js'
import { validFare, isCab } from './taxi.js'
import { Game } from './game.js'
import { random } from './random.js'
import { bridges } from './terrain.js'
import { roads, span } from './island.js'
import { lane, restoreTurn } from './avenues.js'
import { places, stations } from './places.js'
import { openRoom } from './inside.js'
import { contracts, profile } from './dispatch.js'
import { finishes } from './service.js'

// The map, event handlers, textures and static lane definitions never enter
// storage. Only store the changing fields of the 1,700+ everyday actors.
const visitorFields =
  's phase x y nx ny a coach side pace hold target brake'.split(' ')
const trafficFields = 'x y a speed braking slide progress damage'.split(' ')
const shiftFields =
  'clock job stop elapsed heat cooldown resetUntil invincible arrest playing exiting arriving nextStream shake lastPedestrianHit findBay'.split(
    ' ',
  )

function check(value) {
  if (!value) throw Error('Incompatible shift data')
}
function values(object, keys) {
  return keys.map((k) => object[k])
}
function assign(object, keys, row) {
  check(row.length === keys.length)
  for (let i = 0; i < keys.length; i++) {
    const value = row[i]
    if (value == null) continue
    check(Number.isFinite(value) || typeof value === 'boolean')
    object[keys[i]] = value
  }
}
function vehicle(c) {
  return { ...c, bridge: bridges.indexOf(c.bridge) }
}
function restoreVehicle(data) {
  check(
    Number.isFinite(data.x) &&
      Number.isFinite(data.y) &&
      Number.isFinite(data.a) &&
      Number.isFinite(data.speed),
  )
  check(
    Number.isInteger(data.style) &&
      data.style >= 0 &&
      data.style < models.length,
  )
  check(
    data.finish == null ||
      (Number.isInteger(data.finish) && finishes[data.finish]),
  )
  check(data.crewLoan == null || [0, 1, 2].includes(data.crewLoan))
  check(data.crew == null || [0, 1, 2].includes(data.crew))
  check(data.bridge === -1 || bridges[data.bridge])
  check(
    data.damage == null ||
      (Number.isInteger(data.damage) && data.damage >= 0 && data.damage <= 100),
  )
  if (data.leftAt != null)
    check(data.parked && Number.isFinite(data.leftAt) && data.leftAt >= 0)
  if (data.wreckSince != null)
    check(
      data.parked &&
        data.damage === 100 &&
        data.space == null &&
        data.style <= 7 &&
        Number.isFinite(data.wreckSince) &&
        data.wreckSince >= 0,
    )
  if (data.blaze) {
    const f = data.blaze
    check(
      data.damage === 100 &&
        !data.onFoot &&
        !data.boat &&
        (f.duration == null ||
          (Number.isFinite(f.duration) &&
            f.duration >= 6 &&
            f.duration <= 15)) &&
        Number.isFinite(f.started) &&
        Number.isFinite(f.incident) &&
        Number.isFinite(f.water) &&
        f.water >= 0 &&
        f.water < soak,
    )
  }
  return { ...data, bridge: bridges[data.bridge] || null }
}
function road(id) {
  const r = id === -1 ? span : roads[id]
  check(r && Number.isInteger(id))
  return r
}
function saveYield(c) {
  const m = c.yielding
  return m ? [m.width, m.t, m.until] : undefined
}
function restoreYield(c, data) {
  if (data == null) return
  check(Array.isArray(data) && data.length === 3 && data.every(Number.isFinite))
  const [width, t, until] = data
  check(
    width >= 5 &&
      width <= 26 &&
      t >= 0 &&
      t < 2 &&
      until >= 0 &&
      !c.deck &&
      !c.slide &&
      !c.road &&
      !c.diagonal,
  )
  if (c.segment) check(!c.turn?.distance && !c.turn?.committed && !c.clearing)
  else check(c.lane && c.side <= 22)
  check(
    width === shoulderWidth(c, c.segment ? lane(c.segment, c.d) * c.d : c.side),
  )
  c.yielding = { width, t, until }
  c.indicator = t < 1 || until ? 1 : -1
}
function gridValues(c) {
  const row = values(c, trafficFields)
  if (c.rerouted || c.corner || c.gridSignal)
    row.push(saveYield(c) ?? null, saveGridRoute(c))
  else if (c.yielding) row.push(saveYield(c))
  return row
}
function loadGrid(g, c, row) {
  const n = trafficFields.length
  if (row.length === n + 1 || row.length === n + 2) {
    assign(c, trafficFields, row.slice(0, n))
    if (row.length === n + 2) {
      restoreGridRoute(g, c, row[n + 1], check)
      check(!row[n] || (!c.corner && !c.gridSignal))
    }
    restoreYield(c, row[n])
  } else assign(c, trafficFields, row)
}
function streetCar(c) {
  const { turn: t } = c
  const row = [
    c.segment.id,
    c.d,
    c.s,
    c.x,
    c.y,
    c.a,
    c.speed,
    c.pace,
    c.style,
    c.choose.state(),
    c.damage,
    c.indicator,
    c.braking,
    !!c.clearing,
    t?.next.id,
    t?.distance,
    t?.wait,
    t?.committed,
    c.crew,
    ...(c.bypass || c.queued
      ? [null, null, saveBypass(c)]
      : c.localBus
        ? [null, { ...c.localBus }]
        : c.yielding
          ? [saveYield(c)]
          : []),
  ]
  if (c.merge || c.finish || c.fuel != null)
    row[22] = [c.finish ?? 0, c.fuel ?? 100, c.merge]
  if (c.curb) row[23] = [c.curb.s, c.curb.wait, !!c.parked, c.curb.trip]
  return row
}
function restoreStreetCar(row, requiredStyle) {
  const [
    id,
    d,
    s,
    x,
    y,
    a,
    speed,
    pace,
    style,
    seed,
    damage,
    indicator,
    braking,
    clearing,
    next,
    distance,
    wait,
    committed,
    crew,
    yielding,
  ] = row
  check(crew == null || [0, 1, 2].includes(crew))
  const segment = road(id)
  check(
    Math.abs(d) === 1 && [s, x, y, a, speed, pace, seed].every(Number.isFinite),
  )
  check(
    requiredStyle != null
      ? style === requiredStyle
      : Number.isInteger(style) &&
          style >= 0 &&
          (style <= 7 || (style === 8 && crew == null)),
  )
  const c = {
    segment,
    d,
    s,
    x,
    y,
    a,
    speed,
    pace,
    style,
    choose: random(seed),
    ...(crew != null ? { crew } : {}),
    damage,
    indicator,
    braking,
    deck: segment === span,
  }
  if (next != null) check(Number.isFinite(distance) && Number.isFinite(wait))
  restoreTurn(
    c,
    clearing,
    next == null ? null : road(next),
    distance,
    wait,
    committed,
  )
  restoreYield(c, yielding)
  if (row[21] != null) {
    check(
      requiredStyle == null &&
        lane(c.segment, c.d) === 18 * c.d &&
        lane(c.segment, -c.d) === -18 * c.d,
    )
    restoreBypass(c, row[21], check)
  }
  if (row[22] != null) {
    const [finish, fuel, merge] = row[22]
    check(
      style <= 7 &&
        crew == null &&
        Number.isInteger(finish) &&
        finishes[finish] &&
        Number.isFinite(fuel) &&
        fuel >= 0 &&
        fuel <= 100,
    )
    if (!(merge?.side > 15)) Object.assign(c, { finish, fuel })
    if (merge != null) {
      const { start, side, slope } = merge
      check(
        [start, side, slope].every(Number.isFinite) &&
          side >= -6 &&
          (side <= 15 || validDeparture(c, start, side, slope, lane)) &&
          Math.abs(slope) < 0.23 &&
          !c.bypass &&
          !c.yielding &&
          !c.turn?.distance &&
          !c.turn?.committed &&
          !c.clearing &&
          !c.deck &&
          (s - start) * d >= 0 &&
          (s - start) * d < mergeLength(side) &&
          (d > 0 ? segment.len - start : start) >= 155,
      )
      c.merge = { start, side, slope }
    }
  }
  if (row[23] != null) restoreParking(c, row[23], lane, check)
  return c
}

function detachedCar(c) {
  return c.segment ? streetCar(c) : [c.spawnId, gridValues(c)]
}
function saveWorld(game) {
  const { room, contract } = game
  const cars = [],
    street = []
  for (const c of game.traffic) {
    if (c.segment) street.push(streetCar(c))
    else {
      const row = [c.spawnId, gridValues(c)]
      if (c.style === 8) row.push(true)
      cars.push(row)
    }
  }
  return {
    state: values(game, shiftFields),
    random: game.rng.state(),
    player: vehicle(game.p),
    crossings: game.crossings,
    harbor: game.harbor?.map((c) => ({ ...c })),
    ferry: game.ferry && { ...game.ferry },
    trick: game.trick,
    jump: game.jump && { ...game.jump },
    power: game.power,
    scout: game.scout,
    encounters: saveScenes(game),
    disputeReady: game.disputeReady,
    dispute: saveDispute(game, detachedCar),
    reclaim: validClaim(game)
      ? {
          driver: game.encounters.drivers.indexOf(game.reclaim.driver),
          car: detachedCar(game.reclaim.car),
        }
      : undefined,
    partner: savePartner(game),
    recruitReady: game.recruitReady,
    assistReady: game.assistReady,
    fight: game.fight,
    clash: game.clash,
    clashReady: game.clashReady,
    fightReady: game.fightReady,
    drivers: saveDrivers(game, vehicle),
    pitReady: game.pitReady,
    pitHold: game.pitHold,
    waitingBus:
      game.waitingBus && atStop(game) ? { ...game.waitingBus } : undefined,
    cabTrips: game.cabTrips,
    shuttle: game.shuttle?.cab
      ? saveRide(game, streetCar)
      : game.shuttle && {
          ...game.shuttle,
          car: game.shuttle.car ? streetCar(game.shuttle.car) : null,
        },
    taxi: game.taxi,
    rescue: game.rescue?.kind === 'patrol' ? savePatrol(game) : game.rescue,
    patrolStops: game.patrolStops,
    rescues: game.rescues,
    firesOut: game.firesOut,
    bursts: game.bursts,
    responders: game.responders.map((c) => ({
      ...vehicle(c),
      medic: c.medic && vehicle(c.medic),
    })),
    boostRun: game.boostRun && {
      ...game.boostRun,
      hunters: game.boostRun.hunters.map(vehicle),
    },
    vitals: game.vitals,
    footPower: game.footPower,
    trips: game.trips,
    fares: game.fares,
    booking: game.booking,
    presses: contract ? undefined : game.presses,
    parked: game.parked.map(vehicle),
    hitched: game.hitched?.cargoId,
    towed: game.towed ? game.parked.indexOf(game.towed) : undefined,
    recoveries: game.recoveries,
    blockade: game.blockade,
    blockReady: game.blockReady,
    police: game.police.map((c) => ({
      ...vehicle(c),
      officer: c.officer && vehicle(c.officer),
    })),
    airUnit: game.airUnit,
    tracked: game.tracked,
    search: game.heat && game.search ? { ...game.search } : undefined,
    cooldownMax: game.cooldownMax,
    getaway: game.getaway,
    back: game.returnPoint,
    way: game.waypoint && { x: game.waypoint.x, y: game.waypoint.y },
    excursion: game.excursion,
    room: room && {
      place: places.indexOf(room.place),
      bay: room.place.bay,
      to: stations.indexOf(room.to),
      local: room.local,
      actor: room.actor,
      elapsed: room.elapsed,
    },
    run: contract && {
      freight: contract.job.freight,
      trailer:
        contract.trailer && values(contract.trailer, ['x', 'y', 'a', 'deck']),
      dwell: contract.dwell,
      overtime: saveOvertime(game),
      cut: contract.job.cut,
      trace: contract.trace,
      chapter: contract.job.chapter,
      lights: contract.lights,
      turf: contract.job.turf,
      bout: contract.job.bout,
      episode: contract.job.episode,
      phone: contract.job.phone,
      deal: contract.job.deal,
      hold: contract.hold,
      i: contract.i,
      time: contract.time,
      hits: contract.hits,
      step: contract.step,
      started: contract.started,
      clear: contract.clear,
    },
    rival: game.rival,
    visitors: game.visitors.map((v) => values(v, visitorFields)),
    cars,
    street,
    crosswalks: saveCrosswalks(game),
    contacts: [...game.contacts],
    runners: [...game.runners],
    tracks: game.tracks,
    sparks: game.sparks,
  }
}

function restoreWorld(data, career) {
  // Older saves have only civilian grid traffic. Restore the exact fleet.
  const g = new Game(null, false)
  assign(g, shiftFields, data.state)
  check(Number.isInteger(g.job) && g.job >= 0 && g.job <= g.jobCount)
  check(
    Number.isInteger(g.stop) &&
      g.stop >= 0 &&
      (g.done ? g.stop === 0 : g.stop < g.total),
  )
  if (data.vitals !== undefined) {
    check(validVitals(data.vitals))
    g.vitals = { ...data.vitals, ready: { ...data.vitals.ready } }
  }
  g.rng = random(data.random)
  g.money = career.cash
  g.radio = career.radio
  g.album = career.album
  g.jumps = career.jumps
  restoreFootPower(g, data, check)
  if (data.power != null) {
    check(
      (!data.run || (data.run.overtime && data.power.type === 'jump')) &&
        validPower(data.power, g.clock),
    )
    g.power = { ...data.power }
  }
  if (data.trick) {
    const { height, slide } = data.trick
    check(
      Number.isFinite(height) &&
        height >= 0 &&
        Number.isFinite(slide) &&
        slide >= 0,
    )
    g.trick = { height, slide }
    if (data.trick.clearance === true) g.trick.clearance = true
  }
  if (data.pitReady != null) {
    check(
      Array.isArray(data.pitReady) &&
        data.pitReady.length <= districts.length &&
        data.pitReady.every(
          (t) =>
            t == null || (Number.isFinite(t) && t >= 0 && t <= g.clock + 90),
        ),
    )
    check(
      Number.isFinite(data.pitHold) && data.pitHold >= 0 && data.pitHold < 1.2,
    )
    g.pitReady = [...data.pitReady]
    g.pitHold = data.pitHold
  }
  g.sales = career.sales
  g.trust = career.trust
  g.grudges = career.grudges
  g.parts = career.garage
  g.salvage = career.salvage
  g.lockup = career.lockup
  check(
    data.scout == null ||
      (Number.isInteger(data.scout) && models[data.scout]?.price),
  )
  g.scout = data.scout ?? null
  const p = (g.p = restoreVehicle(data.player))
  if (data.run) check((p.style === hauler) === (data.run.freight != null))
  check(
    !p.beacon || ([8, 10, 14, atlas].includes(p.style) && !p.boat && !p.onFoot),
  )
  check([p.vx, p.vy, p.vz, p.boost, p.air, p.ground].every(Number.isFinite))
  check(!p.boat || Number.isFinite(p.throttle))
  check(
    Number.isInteger(g.heat) &&
      g.heat >= 0 &&
      g.heat <= maxHeat &&
      Number.isFinite(g.clock),
  )
  check(p.x >= -8500 && p.x <= 19500 && p.y >= -24500 && p.y <= 46500)
  for (const key of [
    'trips',
    'cabTrips',
    'fares',
    'rescues',
    'firesOut',
    'crossings',
    'patrolStops',
  ]) {
    const value = data[key] ?? 0
    check(Number.isSafeInteger(value) && value >= 0)
    g[key] = value
  }
  if (data.taxi) {
    check(
      !data.run && !data.room && !g.findBay && isCab(p) && validFare(data.taxi),
    )
    g.taxi = { ...data.taxi }
  }
  restoreFerry(g, data, check)
  if (data.shuttle) {
    check(
      !data.run &&
        !data.room &&
        !data.taxi &&
        !data.rescue &&
        !data.boostRun &&
        !data.getaway &&
        !g.findBay,
    )
    if (!data.shuttle.cab)
      g.shuttle = restoreBus(data.shuttle, g, check, restoreStreetCar)
  }
  g.parked = data.parked.map(restoreVehicle)
  restoreYards(g, data, check)
  restoreTow(g, data, check)
  restorePrecinct(g, data, check)
  restorePresses(g, data, check)
  const checkedOut = new Set()
  for (const c of [p, ...g.parked]) {
    const id = c.space
    if (id == null) continue
    check(
      !data.run &&
        !checkedOut.has(id) &&
        Number.isInteger(id) &&
        !c.onFoot &&
        !c.boat &&
        g.lockup.cars[id]?.style === c.style &&
        !c.loan &&
        !c.unitLoan &&
        !c.courtesy &&
        c.crewLoan == null &&
        !c.boostTarget &&
        c.site == null,
    )
    checkedOut.add(id)
  }
  g.police = data.police.map((row) => {
    const car = restoreVehicle(row)
    if (car.officer) {
      const o = car.officer
      check(
        [o.x, o.y, o.a, o.stride].every(Number.isFinite) &&
          typeof o.returning === 'boolean',
      )
      check(o.bridge === -1 || bridges[o.bridge])
      car.officer = { ...o, bridge: bridges[o.bridge] || null }
    }
    return car
  })
  restoreBlock(g, data, check)
  g.tracked = !!data.tracked
  loadSearch(g, data.search, check)
  g.cooldownMax = [8, 2.5, 12].includes(data.cooldownMax)
    ? data.cooldownMax
    : 12
  if (data.airUnit) {
    const h = data.airUnit
    check(
      g.heat >= 4 &&
        [h.x, h.y, h.vx, h.vy, h.phase, h.lightX, h.lightY].every(
          Number.isFinite,
        ),
    )
    g.airUnit = { ...h }
  }
  if (data.boostRun) {
    const r = data.boostRun
    check(
      !data.getaway &&
        !data.run &&
        !data.taxi &&
        !data.room &&
        !p.boat &&
        !g.findBay &&
        !g.vitals.track &&
        g.vitals.lives,
    )
    check(
      Number.isInteger(r.buyer) &&
        raids[r.buyer] &&
        typeof r.taken === 'boolean' &&
        typeof r.escaped === 'boolean',
    )
    check(
      (r.curb == null
        ? r.base === raids[r.buyer].base
        : Number.isInteger(r.curb) && r.base === 550) && destination(r),
    )
    check(
      [r.seconds, r.clear, r.pinned, r.hold].every(
        (n) => Number.isFinite(n) && n >= 0,
      ) &&
        r.seconds > 0 &&
        r.seconds < 2000 &&
        r.hold <= 1 &&
        r.clear <= 3.1 &&
        r.pinned < 2.5,
    )
    check(
      Array.isArray(r.hunters) &&
        r.hunters.length <= 2 &&
        (!r.escaped || !r.hunters.length),
    )
    const targets = g.parked.filter((c) => c.boostTarget)
    check(
      r.taken
        ? !p.onFoot && p.crew === ownerOf(r.buyer) && !targets.length
        : p.onFoot &&
            r.curb == null &&
            !r.hunters.length &&
            targets.length === 1 &&
            targets[0].crew === ownerOf(r.buyer),
    )
    g.boostRun = { ...r, hunters: r.hunters.map(restoreVehicle) }
  } else check(!g.parked.some((c) => c.boostTarget))
  if (data.getaway) {
    const { id, start } = data.getaway
    check(
      Number.isInteger(id) &&
        getaways[id] &&
        Number.isFinite(start) &&
        start <= g.clock &&
        start >= 0,
    )
    check(
      g.heat > 0 &&
        !data.run &&
        !data.taxi &&
        !data.room &&
        !p.boat &&
        data.back,
    )
    g.getaway = { id, start }
  }
  if (data.back)
    check([data.back.x, data.back.y, data.back.a].every(Number.isFinite))
  g.returnPoint = data.back
  if (data.way && !data.run) {
    check([data.way.x, data.way.y].every(Number.isFinite))
    // Keep an active supply or workshop route in front of the pin.
    const { findBay } = g,
      { track } = g.vitals
    g.setWaypoint(data.way)
    g.findBay = findBay
    g.vitals.track = track
  }
  g.excursion = data.excursion
  if (data.room) {
    const { place, to, actor, elapsed, bay } = data.room
    const shop = garages[bay]
    if (bay != null)
      check(
        place === -1 &&
          Number.isInteger(bay) &&
          shop &&
          !data.run &&
          !p.boat &&
          !p.deck &&
          !g.heat &&
          Math.hypot(p.x - shop.x, p.y - shop.y) < 94,
      )
    check(
      p.onFoot &&
        (shop || places[place]) &&
        Number.isFinite(actor.x) &&
        Number.isFinite(actor.y),
    )
    g.room = shop ? garageRoom(g, shop) : openRoom(places[place])
    if (to !== -1) {
      check(g.room.station && stations[to])
      g.room.to = stations[to]
    }
    g.room.actor = actor
    g.room.elapsed = elapsed
    restoreLocal(g, data, check)
  }
  if (data.run) {
    const { i, step, time, turf, bout, episode, phone, hold = 0 } = data.run
    const { chapter, lights, cut, trace, freight, trailer, dwell } = data.run
    const { overtime } = data.run
    if (overtime != null)
      check(
        readyStage(career, overtime.id) &&
          i === 0 &&
          [chapter, cut, freight, phone, turf, bout, episode].every(
            (v) => v == null,
          ) &&
          !g.room &&
          !p.onFoot &&
          !p.boat &&
          p.style === stages[overtime.id].style,
      )
    if (freight != null)
      check(
        Number.isInteger(freight) &&
          loads[freight] &&
          i === 0 &&
          [chapter, lights, cut, trace, phone, turf, bout, episode].every(
            (v) => v == null,
          ),
      )
    else check(!trailer)
    if (cut != null)
      check(
        unlocked(career.album, cut) &&
          i === 0 &&
          [chapter, lights, phone, turf, bout, episode].every(
            (v) => v == null,
          ) &&
          !data.room &&
          !!p.onFoot === !!cuts[cut].start.foot &&
          !!p.boat === !!cuts[cut].start.boat &&
          p.style === 9 &&
          validTrack(cuts[cut], trace, step, time),
      )
    else check(trace == null)
    if (chapter != null)
      check(
        readyChapter(career, chapter) &&
          i === chapter * 3 &&
          [phone, turf, bout, episode].every((v) => v == null) &&
          !p.onFoot &&
          !p.boat &&
          !g.room &&
          p.style === chapters[chapter].style,
      )
    else check(lights == null)
    const { deal } = data.run
    if (deal != null)
      check(
        phone != null &&
          phones[phone]?.offers &&
          step >= phones[phone].steps.length - 1,
      )
    if (phone != null)
      check(
        unlockedPhone(career, phone) &&
          i === phones[phone].team * 3 &&
          turf == null &&
          bout == null &&
          episode == null,
      )
    if (episode != null)
      check(
        turf == null &&
          bout == null &&
          i === episode * 3 &&
          availableEpisode(career, episode),
      )
    if (bout != null)
      check(
        Number.isInteger(bout) &&
          bouts[bout] &&
          career.turf.owners[bout] === i / 3 &&
          turf == null &&
          p.onFoot &&
          !p.boat &&
          !data.room &&
          !p.deck &&
          !data.taxi &&
          !data.getaway &&
          !g.heat &&
          data.fight,
      )
    if (turf != null) {
      check(
        eligible(career, turf, i / 3) &&
          !p.onFoot &&
          !p.boat &&
          !data.room &&
          p.crew === i / 3,
      )
    }
    const job =
      overtime != null
        ? stages[overtime.id]
        : freight != null
          ? loads[freight]
          : cut != null
            ? cuts[cut]
            : chapter != null
              ? chapters[chapter]
              : phone != null
                ? phoneJob(phone, deal)
                : bout != null
                  ? bouts[bout]
                  : turf != null
                    ? raceJob(turf, i / 3)
                    : episode != null
                      ? episodes[episode]
                      : contracts[i]
    check(
      job?.steps[step] &&
        Number.isInteger(step) &&
        Number.isInteger(i) &&
        time >= 0 &&
        (overtime != null || time < job.seconds),
    )
    const { hits, started, clear } = data.run
    check(
      Number.isFinite(time) &&
        Number.isInteger(hits) &&
        typeof started === 'boolean',
    )
    g.contract = { i, job, step, time, hits, started, clear }
    if (freight != null) {
      check(Array.isArray(trailer) && trailer.length === 4)
      const [x, y, a, deck] = trailer
      Object.assign(g.contract, { trailer: { x, y, a, deck }, dwell })
      check(validLoad(g.contract, p))
    }
    if (cut != null) {
      g.contract.trace = {
        frames: [...trace.frames],
        splits: [...trace.splits],
      }
      g.contract.ghost = career.album.best[cut]
      if (step && g.contract.ghost) {
        const t = trace.splits.at(-1)
        g.contract.delta = {
          time: t / 100,
          delta: t - g.contract.ghost.splits[step - 1],
        }
      }
    }
    if (chapter != null) {
      g.contract.lights = { ...lights }
      check(validLights(g.contract))
    }
    if (phone != null) {
      check(
        Number.isFinite(hold) &&
          hold >= 0 &&
          (!hold || hold < job.steps[step].hold),
      )
      g.contract.hold = hold
    }
    if (turf != null) {
      g.rival = restoreRacer(job, career.turf.owners[turf], data.rival)
      check(g.rival)
    }
    if (job.race) {
      check(data.rival?.race)
      g.rival = data.rival
    }
  }
  // Remove taken cars and closed lanes from the freshly built simulation.
  // Broadway's diagonal lanes are shared arrays outside game.lanes.
  const lanes = new Set(g.traffic.map((c) => c.lane).filter(Boolean))
  for (const lane of lanes) lane.length = 0
  const fleet = g.traffic
  g.traffic = []
  for (const [id, row, beat] of data.cars) {
    const c = fleet[id]
    check(c && Number.isInteger(id))
    if (beat != null) {
      check(
        beat === true &&
          c.lane &&
          !c.diagonal &&
          [0, 1, 2, 7].includes(c.style),
      )
      c.style = 8
    }
    fleet[id] = null
    loadGrid(g, c, row)
    if (c.diagonal) locateBroadway(g, c, check)
    c.lane?.push(c)
    g.traffic.push(c)
  }
  const serving = new Set(g.shuttle ? [g.shuttle.line] : [])
  for (const row of data.street) {
    const local = row[20]
    const c = restoreStreetCar(row, local ? 15 : undefined)
    if (local) {
      check(!data.run && !serving.has(local.line))
      restoreLocalBus(c, local, check)
      serving.add(local.line)
    }
    g.traffic.push(c)
  }
  if (data.shuttle?.cab)
    g.shuttle = restoreRide(data.shuttle, g, check, restoreStreetCar)
  if (data.run?.overtime)
    restoreOvertime(g, data.run.overtime, data.cars.length, check)
  applyControl(g, career.turf)
  loadScenes(g, data.encounters, check)
  function detached(row) {
    if (row.length !== 2) return restoreStreetCar(row)
    const [id, values] = row
    check(Number.isInteger(id) && fleet[id])
    const source = fleet[id]
    fleet[id] = null
    loadGrid(g, source, values)
    return source
  }
  if (data.reclaim) {
    const { driver, car } = data.reclaim
    check(Number.isInteger(driver) && Array.isArray(car))
    g.reclaim = { driver: g.encounters.drivers[driver], car: detached(car) }
    check(validClaim(g))
  }
  check(g.visitors.length === data.visitors.length)
  g.visitors.forEach((v, i) => assign(v, visitorFields, data.visitors[i]))
  restoreCrosswalks(g, data.crosswalks, check)
  g.contacts = new Map(data.contacts)
  const wrecks = g.parked.filter((c) => c.site != null)
  if (data.rescue?.kind !== 'fire') check(!wrecks.length)
  if (data.rescue) {
    const r = data.rescue,
      fire = r.kind === 'fire'
    check(
      !data.run &&
        !data.boostRun &&
        !data.getaway &&
        !data.taxi &&
        !data.room &&
        !g.findBay &&
        !g.vitals.track &&
        g.vitals.health &&
        (r.kind === 'patrol' || p.style === (fire ? 14 : 10)) &&
        !p.onFoot &&
        !p.boat,
    )
    if (r.kind === 'patrol') restorePatrol(g, r, check)
    else {
      check(
        Number.isInteger(r.id) &&
          offers[r.id] &&
          Number.isFinite(r.seconds) &&
          r.seconds > 0 &&
          r.seconds <= offers[r.id].limit &&
          Number.isFinite(r.hold) &&
          r.hold >= 0 &&
          r.hold < (fire ? soak : transferTime),
      )
      if (fire) {
        const sites = offers[r.id].stops
        check(
          sites &&
            Number.isInteger(r.step) &&
            sites[r.step] &&
            wrecks.length === sites.length &&
            !r.loaded,
        )
        sites.forEach((s, i) =>
          check(
            wrecks.some(
              (c) =>
                c.site === i &&
                c.x === s.x &&
                c.y === s.y &&
                c.parked &&
                c.damage === 100 &&
                !c.blaze,
            ),
          ),
        )
      } else
        check(
          !r.kind &&
            calls[r.id] &&
            typeof r.loaded === 'boolean' &&
            Number.isSafeInteger(r.hits) &&
            r.hits >= 0,
        )
      g.rescue = { ...r }
    }
  }
  if (data.responders) {
    check(
      Array.isArray(data.responders) &&
        data.responders.length <= 3 &&
        data.responders.filter((c) => c.style === 14).length <= 1 &&
        data.responders.filter((c) => c.style === 10).length <= 2,
    )
    g.responders = data.responders.map((row) => {
      const c = restoreVehicle(row)
      if (c.style === 14) {
        check(
          ['approach', 'depart'].includes(c.phase) &&
            !c.medic &&
            Number.isFinite(c.elapsed) &&
            Number.isFinite(c.incident),
        )
        return c
      }
      check(
        c.style === 10 &&
          ['approach', 'walk', 'aid', 'carry', 'depart'].includes(c.phase) &&
          [c.elapsed, c.patient.x, c.patient.y].every(Number.isFinite),
      )
      if (c.phase !== 'depart')
        check(Number.isFinite(g.contacts.get(c.key)?.until))
      if (['walk', 'aid', 'carry'].includes(c.phase)) {
        const m = c.medic
        check([m.x, m.y, m.a, m.stride].every(Number.isFinite))
        c.medic = { ...m, bridge: bridges[m.bridge] || null }
      } else c.medic = null
      return c
    })
  }
  restoreFight(g, data, check)
  restoreDispute(g, data, check, detached)
  loadPartner(g, data, check)
  loadJump(g, data.jump, check)
  loadDrivers(g, data.drivers, check, restoreVehicle)
  loadClash(g, data, check)
  g.runners = new Map(data.runners)
  g.tracks = data.tracks
  g.sparks = data.sparks
  check(
    data.bursts == null ||
      (Array.isArray(data.bursts) && data.bursts.length <= 16),
  )
  g.bursts = (data.bursts ?? []).map((b) => {
    check(
      [b.x, b.y, b.a, b.at].every(Number.isFinite) &&
        b.at <= g.clock &&
        typeof b.deck === 'boolean',
    )
    return { ...b }
  })
  check(Array.isArray(g.tracks) && Array.isArray(g.sparks))
  if (data.waitingBus) {
    const { line, index } = data.waitingBus
    const stop = atStop(g)
    check(stop && stop.c.localBus.line === line && stop.index === index)
    g.waitingBus = { line, index }
  }
  return g
}

// One atomic write covers both the balance and the run that earned it.
// After a result the next playable state is the underlying courier shift.
export function snapshot(game, shift, career) {
  syncCars(shift || game)
  const current = game.contract?.result ? shift : game
  const state = {
    ...profile(career),
    version: 1,
    saved: Date.now(),
    world: saveWorld(current),
  }
  if (current.contract) state.shift = saveWorld(shift)
  return state
}
export function recover(data) {
  check(data?.version === 1 && Number.isFinite(data.saved) && data.world)
  const career = profile(data)
  const game = restoreWorld(data.world, career)
  const shift = game.contract ? restoreWorld(data.shift, career) : null
  check(!shift?.contract)
  return { game, shift, career }
}
