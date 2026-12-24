import { outsideDriver, abandonCurbCars } from './curb-driver.js'
import { parkingView } from './parking.js'
import { tickFootPower } from './foot-powers.js'
import {
  broadwayStop,
  streetBar,
  seedBroadway,
  approachWidth,
  driveBroadway,
  locateBroadway,
  finishBroadway,
} from './broadway-traffic.js'
import {
  approachGrid,
  returnFromWest,
  startCorner,
  followCorner,
  cornerBlocked,
  turnSpeed,
} from './midtown.js'
import { release } from './precincts.js'
import { newPresses, tickPresses } from './press.js'
import { protest, tickDispute, finishDispute } from './roadside.js'
import { tickClash, corners } from './clashes.js'
import { makeWay, steerAside, sidePose } from './make-way.js'
import { assignBeat, watchedTheft } from './beat.js'
import { climb, tickJump, jumpRecords } from './jumps.js'
import { recruit, tickPartner } from './partner.js'
import { choosing } from './phones.js'
import { patrolRoute, observeTurn } from './traffic-patrol.js'
import { maxHeat, releaseBlock } from './roadblock.js'
import { drivingTow, towGoal, localCar } from './tow.js'
import {
  stageYards,
  destination,
  passYard,
  freeTruck,
  nearestCargo,
} from './yards.js'
import { moveLoad, sections, lift } from './freight.js'
import { railAction } from './rail.js'
import { stepCrosswalks } from './crosswalks.js'
import { tickHarbor } from './harbor.js'
import { tickFerry, ferryGoal, ferryAction } from './ferry.js'
import { report, switchCar } from './search.js'
import { archive, collectReel } from './reels.js'
import { powered, tickPower } from './powers.js'
import { clearCrewCars, tickCrews, callBackup } from './crew-drive.js'
import {
  atStop,
  catchBus,
  checkBoarding,
  streamBuses,
  busHolding,
  checkStop,
  nextStop,
  requestStop,
  rideBus,
  tickBus,
} from './shuttle.js'
import {
  lockup,
  insideGarage,
  door,
  enterGarage,
  selectedSpace,
  driveOut,
} from './lockup.js'
import { earn, stunt, scorecard } from './score.js'
import {
  newEncounters,
  displace,
  carTaken,
  tickScene,
  sceneGoal,
  endScene,
} from './encounters.js'
import { punchTarget, punch, streetFight, endFight, tickBout } from './bouts.js'
import { canScout, matches } from './salvage.js'
import { ledger, specs } from './models.js'
import {
  standings,
  crewService,
  colorTraffic,
  offerCar,
  borrowCar,
} from './turf.js'
import {
  collect,
  hurt,
  newVitals,
  tracked,
  recoverAtClinic,
} from './recovery.js'
import {
  boostGoal,
  boostTask,
  tagTraffic,
  startBoost,
  tickBoost,
  cancelBoost,
} from './boost.js'
import { pursue } from './pursuit.js'
import { taxiRoute, taxiGoal, taxiTask, tickTaxi } from './taxi.js'
import { dent, condition, serviceRoute } from './service.js'
import { endContract, tickContract, targetPoint, task } from './dispatch.js'
import {
  core,
  shoreContact,
  onLand,
  updateDeck,
  raised,
  district,
  squareAt,
} from './island.js'
import { closest, landing, helm } from './places.js'
import { openRoom, stepRoom } from './inside.js'
import { ignite, tickFires, stopWreck } from './fire.js'
import { signalBlocker } from './bypass.js'
import { stream, driveSegment, crossingSiren, lane } from './avenues.js'
import { StreetTable } from './street-table.js'
import {
  nearbyCar,
  clearance,
  sameLevel,
  enterCar,
  leaveCar,
  walk,
  mustYield,
  touchesParked,
} from './access.js'
import { parkVisitors, moveVisitors, clearArrival } from './park-life.js'
import {
  grade,
  terrainHeight,
  suspension,
  bridgeLevel,
  resetHeight,
  hardscape,
} from './terrain.js'
import {
  bankContact,
  streetNumber,
  parkRoads,
  alongRoad,
  parkStops,
} from './park.js'
import { parkTop, parkBottom, firstRow, parkSouth } from './broadway.js'
import { random } from './random.js'
import {
  dispatchMedic,
  tickResponders,
  releasePatient,
  tickCall,
  rescueGoal,
  rescueTask,
  endCall,
} from './medic.js'
import { updateContacts } from './walkers.js'
import { wallContact } from './lots.js'
import {
  W,
  H,
  RX,
  RY,
  diagonalX,
  ROWS,
  verticalRed,
  slope,
  north,
  south,
  broadwayPoint,
} from './broadway.js'
import { network } from './navigation.js'
import { arrival, snapToStreet, waypointRoute } from './waypoint.js'
export { W, H, RX, RY, ROWS }
export const COLS = 5,
  ENDX = W * (COLS - 1),
  ENDY = H * (ROWS - 1)
export const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const streets = ['9th Ave', '8th Ave', '7th Ave', '6th Ave', '5th Ave']
export function street(row) {
  const n = streetNumber(row)
  return (
    'W ' +
    n +
    (n % 100 >= 11 && n % 100 <= 13
      ? 'th'
      : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') +
    ' St'
  )
}
export { random } from './random.js'
export function local(p) {
  const i = clamp(Math.round(p.x / W), 0, COLS - 1),
    j = clamp(Math.round(p.y / H), firstRow, ROWS - 1)
  return { i, j, dx: p.x - i * W, dy: p.y - j * H }
}
const point = (i, j) => (i === 'B' ? broadwayPoint(j) : { x: i * W, y: j * H })
const sign = Math.sign
const braking = new Set(['brake'])

const streetRoute = network(COLS, ROWS)
export const pinStreet = (q) => snapToStreet(q, streetRoute)
export function route(p, goal) {
  if (goal.way) return waypointRoute(p, goal, streetRoute)
  if (goal.cabPath) return [p, ...goal.cabPath, goal]
  if (goal.patrol) return patrolRoute(p, goal)
  if (goal.road && !p.deck) return taxiRoute(p, goal)
  if (goal.direct || p.boat || p.deck || !core(p) || !core(goal))
    return [p, goal]
  return streetRoute(p, goal)
}
export function constrain(p, radius = 11, halfLength = 25) {
  const ux = Math.abs(Math.cos(p.a || 0)),
    uy = Math.abs(Math.sin(p.a || 0))
  const width = radius * ux + halfLength * uy,
    height = radius * uy + halfLength * ux
  p.x = clamp(p.x, width - 8200, 19000 - width)
  p.y = clamp(p.y, parkTop + height - RY, 44500 - height)
  updateDeck(p)
  for (let n = 0; n < 5; n++) {
    const park = squareAt(p.x, p.y)
    let fountain
    if (park) {
      const x = p.x - park.x,
        y = p.y - park.y,
        d = Math.hypot(x, y)
      const depth = halfLength + 73 - d
      if (depth > 1e-5)
        fountain = { depth, nx: d ? x / d : 1, ny: d ? y / d : 0 }
    }
    const hit =
      fountain ??
      shoreContact(p, radius, halfLength) ??
      wallContact(p, radius, halfLength) ??
      bankContact(p, radius, halfLength) ??
      hardscape(p, radius, halfLength)
    if (!hit) return core(p) || p.deck || onLand(p)
    p.x += hit.nx * hit.depth
    p.y += hit.ny * hit.depth
  }
  return (
    (core(p) || p.deck || onLand(p)) &&
    !wallContact(p, radius, halfLength) &&
    !bankContact(p, radius, halfLength) &&
    !hardscape(p, radius, halfLength)
  )
}
// Distance to the closest car ahead in the same lane. This runs for every
// grid car on every step, so read each axis by name: a computed property
// in a loop this hot costs several times as much.
function gapAhead(c, cleared) {
  const { lane, d } = c
  let best = Infinity
  if (c.vertical) {
    const y = c.y
    for (const other of lane) {
      const delta = (other.y - y) * d
      if (delta > 0 && delta < best && !(cleared && other.corner)) best = delta
    }
  } else {
    const x = c.x
    for (const other of lane) {
      const delta = (other.x - x) * d
      if (delta > 0 && delta < best && !(cleared && other.corner)) best = delta
    }
  }
  return best
}
const streetTable = new StreetTable()
const jobs = [
  [
    ['B', 3.45],
    ['B', 3],
    [2, 3],
    [2, 6],
    [2, 9],
  ],
  [
    [3, 5],
    [3, 7],
    [4, 7],
    [4, 9],
    [2, 9],
  ],
  [
    [2, 10],
    [0, 10],
    [0, 6],
    [1, 6],
    [1, 1],
    [2, 1],
  ],
]
export class Game {
  constructor(sharedCity = null, beatCars = true) {
    this.p = {
      x: diagonalX(north * H - 165) + 24,
      y: north * H - 165,
      a: -Math.atan(slope),
      vx: 0,
      vy: 0,
      speed: 0,
      boost: 100,
      onFoot: false,
      style: 9,
      damage: 0,
      finish: 0,
    }
    resetHeight(this.p)
    this.parts = []
    this.encounters = newEncounters()
    this.salvage = ledger()
    this.presses = newPresses()
    this.lockup = lockup()
    this.scout = null
    this.vitals = newVitals()
    this.money = 0
    this.radio = scorecard()
    this.album = archive()
    this.jumps = jumpRecords()
    this.jump = null
    this.boostRun = null
    this.responders = []
    this.rescue = null
    this.rescues = 0
    this.patrolStops = 0
    this.streams = []
    this.bursts = []
    this.firesOut = 0
    this.crossings = 0
    this.waypoint = null
    this.ferry = null
    this.turf = standings()
    this.pitReady = []
    this.pitHold = 0
    this.trust = [0, 0, 0]
    this.grudges = [0, 0, 0]
    this.disputeReady = 0
    this.dispute = null
    this.fight = null
    this.fightReady = 0
    this.clash = null
    this.clashReady = corners.map(() => 0)
    this.tailReady = this.backupReady = 0
    this.partner = null
    this.recruitReady = this.assistReady = 0
    clearCrewCars(this)
    this.sales = [0, 0, 0]
    this.job = 0
    this.stop = 0
    this.clock = 0
    this.trips = 0
    this.fares = 0
    this.taxi = null
    this.shuttle = null
    this.cabTrips = 0
    this.elapsed = 0
    this.finished = false
    this.playing = false
    this.heat = 0
    this.cooldownMax = 12
    this.cooldown = 0
    this.resetUntil = 0
    this.power = null
    this.footPower = null
    this.invincible = 0
    this.arrest = 0
    this.visitors = sharedCity?.visitors ?? parkVisitors()
    this.parked = []
    this.exiting = false
    this.traffic = []
    this.lanes = new Map()
    this.broadway = sharedCity?.broadway ?? new Map()
    this.police = []
    this.blockade = null
    this.blockReady = 0
    this.airUnit = null
    this.tracked = false
    this.getaway = null
    this.tracks = []
    this.crosswalks = sharedCity?.crosswalks ?? new Map()
    this.contacts = new Map()
    this.runners = new Map()
    this.lastPedestrianHit = -Infinity
    this.sparks = []
    this.shake = 0
    this.onEvent = () => {}
    this.rng = random(747)
    if (sharedCity) {
      this.lanes = sharedCity.lanes
      this.traffic = sharedCity.traffic
      this.contacts = sharedCity.contacts
      this.runners = sharedCity.runners
      return
    }
    for (let vertical of [true, false]) {
      const lanes = vertical ? COLS : ROWS
      const length = vertical ? ENDY : ENDX
      const count = vertical ? 14 : 8
      for (let lane = 0; lane < lanes; lane++)
        for (let d of [-1, 1]) {
          for (let k = 0; k < count; k++) {
            const offset = ((k + this.rng() * 0.51) * length) / count
            const side = (vertical ? 22 : 18) * (this.rng() < 0.53 ? 1 : 3)
            const axis = lane * (vertical ? W : H)
            const car = {
              vertical,
              d,
              axis,
              side,
              x: vertical ? axis - d * side : offset,
              y: vertical ? offset : axis + d * side,
              a: vertical ? (d < 0 ? 0 : Math.PI) : (d * Math.PI) / 2,
              style: Math.floor(this.rng() * 8),
              pace: 88 + this.rng() * 58,
              speed: 75,
            }
            if (dist(car, this.p) > 135) {
              const id = [vertical, lane, d, side].join('/')
              if (!this.lanes.has(id)) this.lanes.set(id, [])
              car.lane = this.lanes.get(id)
              car.lane.push(car)
              this.traffic.push(car)
            }
          }
        }
    }
    // Continue the avenue lanes up to their actual ends. Cross-street
    // traffic on the Upper West Side stops at Central Park West.
    const extra = random(590110)
    for (const vertical of [true, false]) {
      for (
        let lane = vertical ? 0 : firstRow;
        lane < (vertical ? COLS : 0);
        lane++
      ) {
        const min = vertical
          ? lane === 2 || lane === 3
            ? parkBottom
            : parkTop
          : 0
        const max = vertical
          ? 0
          : lane > firstRow && lane < parkSouth
            ? W
            : ENDX
        for (const d of [-1, 1])
          for (let k = min + 240; k < max; k += 585) {
            const side = (vertical ? 22 : 18) * (extra() < 0.5 ? 1 : 3)
            const axis = lane * (vertical ? W : H),
              offset = k + extra() * 225
            const id = [vertical, lane, d, side].join('/')
            if (!this.lanes.has(id)) this.lanes.set(id, [])
            const car = {
              vertical,
              d,
              axis,
              side,
              x: vertical ? axis - d * side : offset,
              y: vertical ? offset : axis + d * side,
              a: vertical ? (d < 0 ? 0 : Math.PI) : (d * Math.PI) / 2,
              style: Math.floor(extra() * 8),
              pace: 90 + extra() * 55,
              speed: 80,
              lane: this.lanes.get(id),
            }
            car.lane.push(car)
            this.traffic.push(car)
          }
      }
    }
    // A turn can enter a cross-street lane even when no cars spawned in it.
    for (let j = firstRow + 1; j < parkSouth; j++)
      for (const d of [-1, 1])
        for (const side of [18, 54]) {
          const key = [false, j, d, side].join('/')
          if (!this.lanes.has(key)) this.lanes.set(key, [])
        }
    for (const road of parkRoads.filter((r) => r.cross)) {
      for (let k = 0; k < 8; k++) {
        const d = k % 2 ? 1 : -1,
          s = ((k + 0.5) * road.length) / 8
        this.traffic.push({
          ...alongRoad(road, s, d * 19),
          road,
          d,
          progress: s,
          style: k % 7,
          speed: 105,
        })
      }
    }
    for (const dir of [-1, 1]) {
      const end = dir === 1 ? north * H : south * H
      const start = dir === 1 ? parkBottom : ENDY + 250
      const run = Math.abs(end - start)
      const exit = diagonalX(end)
      const length = run + (dir === 1 ? exit : ENDX - exit) + 250
      const lane = []
      this.broadway.set(dir, lane)
      for (let k = 0; k < Math.floor(length / 450); k++) {
        const car = {
          diagonal: true,
          dir,
          start,
          end,
          exit,
          run,
          length,
          lane,
          progress: ((k + 0.5) * length) / Math.floor(length / 450),
          style: k % 4,
          pace: 100 + this.rng() * 25,
          speed: 96,
        }
        seedBroadway(car)
        locateBroadway(this, car)
        car.lane.push(car)
        this.traffic.push(car)
      }
    }
    // Stable identifiers let saved shifts omit the static lane definitions.
    this.traffic.forEach((car, i) => {
      car.spawnId = i
      tagTraffic(car, i)
      if (beatCars) assignBeat(car, i)
      colorTraffic(car, this.turf)
    })
  }
  get patrols() {
    return this.peer?.police.length
      ? this.police.concat(this.peer.police)
      : this.police
  }
  get place() {
    if (!this.p.onFoot || this.room || raised(this.p)) return null
    return closest(this.p)
  }
  get targetCar() {
    if (this.shuttle?.cab) return null
    const scene = this.encounters.active
    if (
      this.p.onFoot &&
      scene?.stage === 'drive' &&
      sameLevel(this.p, scene.car) &&
      clearance(this.p.x, this.p.y, scene.car) < 30
    )
      return scene.car
    if (this.place || this.room) return null
    return nearbyCar(this)
  }
  takeCar(car) {
    if (this.dispute && this.dispute.car !== car && !car.parked)
      finishDispute(this)
    if (this.dispute?.car === car) finishDispute(this, false)
    this.waitingBus = null
    if (this.encounters.active?.aid) endScene(this, 'Rescue abandoned')
    endFight(this)
    if (this.responders.includes(car)) releasePatient(this, car)
    const located =
      !this.encounters.active && canScout(this) && matches(this, car)
    const from = { x: this.p.x, y: this.p.y }
    const seen = watchedTheft(this, car)
    if (car.holding) releaseBlock(this)
    enterCar(this, car)
    carTaken(this, car, constrain, from)
    startBoost(this, car, constrain)
    if (seen) {
      this.reclaim = null
      this.alertPolice(
        car.style === 8
          ? 'Cruiser taken · Police alerted'
          : 'Car theft witnessed · Police alerted',
      )
    }
    switchCar(this)
    if (located) {
      this.reclaim = null
      this.scout = null
      this.vitals.track = null
      this.findBay = true
      this.onEvent('checkpoint', specs(car).name + ' · Take it to Motor Works')
    }
  }
  get punchTarget() {
    return punchTarget(this, constrain)
  }
  punch() {
    return punch(this, constrain)
  }
  useCar(preferCar = false) {
    if (choosing(this.contract)) return
    if (this.contract?.trailer)
      return this.onEvent('button', 'Freight · J to pause or leave')
    if (this.encounters.active?.aid) {
      endScene(this, 'Rescue abandoned')
      return
    }
    if (this.room?.local) return railAction(this)
    if (this.contract?.overtime)
      return this.onEvent('button', 'Overtime • J to pause or leave')
    if (this.contract?.trace)
      return this.onEvent('button', 'Time trial · J to pause or leave')
    if (this.ferry) return ferryAction(this)
    if (this.shuttle?.car || this.shuttle?.cab)
      return requestStop(this, constrain)
    if (this.contract?.job.bout != null) return
    if (
      (this.contract?.job.turf != null || this.contract?.lights) &&
      !this.contract.started
    ) {
      this.onEvent('button', 'Accelerate to start · J to leave')
      return
    }
    const p = this.p
    const scene = this.encounters.active
    if (
      p.onFoot &&
      scene?.stage === 'drive' &&
      sameLevel(p, scene.car) &&
      clearance(p.x, p.y, scene.car) < 30
    ) {
      this.takeCar(scene.car)
      return
    }
    if (this.room) {
      if (this.room.to) return
      if (insideGarage(this)) {
        const id = selectedSpace(this)
        if (this.lockup.cars[id]) {
          if (!driveOut(this, id, constrain))
            this.onEvent('button', 'Exit blocked · Try another bay')
          return
        }
      }
      this.room = null
      this.onEvent('door')
      return
    }
    if (p.boat) {
      const { port, best } = landing(p)
      if (best > 205) {
        this.onEvent('button', 'Approach an amber pier to dock')
        return
      }
      this.relocate(port, true)
      this.onEvent('door', 'Docked  ·  ' + port.name)
      return
    }
    if (p.onFoot && !preferCar) {
      const stop = atStop(this)
      if (stop) return catchBus(this, stop)
    }
    if (preferCar && p.onFoot) {
      const car = nearbyCar(this)
      if (car) {
        this.takeCar(car)
        return
      }
    }
    if (
      this.boostRun &&
      !this.boostRun.taken &&
      p.onFoot &&
      nearbyCar(this)?.boostTarget
    ) {
      this.takeCar(nearbyCar(this))
      return
    }
    const loan = offerCar(this)
    if (loan) {
      endFight(this)
      return borrowCar(this, loan)
    }
    const place = this.place
    if (place) {
      if (this.boostRun) cancelBoost(this, 'Pickup abandoned')
      if (this.heat) {
        this.onEvent('button', 'Lose the police first')
        return
      }
      if (place.kind === 'pier') {
        if (this.contract && task(this)?.pickup === place)
          return this.onEvent('button', 'Stand still to load the crate')
        this.relocate(place.boat, false)
        p.boat = true
        p.throttle = 0
        this.onEvent('door', 'Launch  ·  Dock at amber piers')
      } else {
        endFight(this)
        this.room = openRoom(place)
        p.speed = p.vx = p.vy = 0
        this.onEvent('door')
      }
      return
    }
    if (this.p.onFoot) {
      const car = this.targetCar
      if (car) this.takeCar(car)
      else if (door(this)) enterGarage(this)
      else this.onEvent('button', 'Move closer to a car')
    } else if (this.exiting) {
      this.exiting = false
      this.onEvent('button', 'Staying in the car')
    } else if (this.p.air > 0 || this.p.speed > 15) {
      this.exiting = true
      this.onEvent('button', 'Stopping to get out')
    } else {
      this.playing = true
      this.exitVehicle()
      if (
        this.p.onFoot &&
        (this.contract?.job.turf != null || this.contract?.lights)
      )
        endContract(this, 'Car abandoned')
      if (this.p.onFoot && this.rescue) endCall(this)
      if (this.p.onFoot && this.boostRun) cancelBoost(this, 'Car abandoned')
    }
  }
  exitVehicle() {
    const scene = this.encounters.active
    const unattended =
      !scene &&
      !this.heat &&
      !this.stop &&
      !this.contract &&
      !this.taxi &&
      !this.rescue &&
      !this.shuttle &&
      !this.boostRun &&
      !this.getaway &&
      !this.match &&
      !this.findBay
    leaveCar(this, constrain)
    if (unattended && this.p.onFoot) this.parked.at(-1).leftAt = this.clock
    if (this.partner?.riding && this.p.onFoot) tickPartner(this, 0, constrain)
    if (this.p.onFoot && scene?.theft && scene.stage === 'return')
      endScene(this, 'Car abandoned · Recovery ended')
  }
  callBackup() {
    return this.p.onFoot
      ? recruit(this, constrain)
      : callBackup(this, constrain)
  }
  relocate(target, foot) {
    this.swing = null
    this.booking = null
    finishDispute(this)
    this.waitingBus = null
    this.clash = null
    this.partner = null
    this.hitched = this.towed = null
    if (foot) delete this.p.cabId
    clearCrewCars(this)
    this.trick = null
    this.jump = this.jumpResult = null
    if (foot) delete this.p.space
    endFight(this)
    endScene(this)
    this.reclaim = null
    this.ferry = null
    delete this.p.hornUntil
    this.encounters.drivers = []
    this.vitals.track = null
    this.pitHold = 0
    this.findBay = false
    this.room = null
    this.exiting = false
    Object.assign(this.p, {
      deck: !!target.deck,
      x: target.x,
      y: target.y,
      a: target.a,
      onFoot: foot,
      boat: false,
      vx: 0,
      vy: 0,
      speed: 0,
      braking: false,
      boosting: false,
      stride: 0,
      sprint: false,
    })
    resetHeight(this.p)
    this.shake = 0
    this.playing = true
    this.invincible = 0.5
    this.nextWalkScan = this.nextWalkCheck = this.nextStream = 0
    this.arriving = true
  }
  visitCity(target) {
    if (this.ferry) return
    if (
      this.contract ||
      this.shuttle ||
      this.taxi ||
      this.rescue ||
      this.boostRun
    )
      return
    if (this.heat || this.resetUntil > this.clock || this.room?.to) return
    const start = { x: this.p.x, y: this.p.y, a: this.p.a, deck: this.p.deck }
    if (target.kind && !this.p.boat && !this.p.onFoot) {
      if (this.p.air > 0) {
        this.onEvent('button', 'Land before leaving the car')
        return
      }
      leaveCar(this, constrain)
      if (!this.p.onFoot) return
      start.x = this.p.x
      start.y = this.p.y
    }
    this.returnPoint ??= start
    this.excursion = target.name
    this.relocate(target, !!target.kind || this.p.onFoot || !!this.p.boat)
    if (target.kind === 'yard') stageYards(this)
    if (target.parking) {
      stream(this)
      parkingView(this, target.parking)
    }
    // The rush-hour view starts one car length behind a live approach.
    if (target.queue != null && !this.p.onFoot) {
      stream(this, null, target.queue)
      this.invincible = 0.25
    }
    this.onEvent('checkpoint', target.name)
  }
  visitPark(stop) {
    if (this.ferry || this.room?.local) return
    if (
      this.contract ||
      this.shuttle ||
      this.taxi ||
      this.rescue ||
      this.boostRun
    )
      return
    if (this.heat || this.resetUntil > this.clock) return
    this.exiting = false
    const returning = !!this.returnPoint && stop == null
    const target = returning ? this.returnPoint : parkStops[stop ?? 0]
    if (returning && (this.p.loan || this.p.unitLoan) && !this.p.onFoot) {
      if (this.p.air)
        return this.onEvent('button', 'Land before leaving the vehicle')
      leaveCar(this, constrain)
      if (!this.p.onFoot) return
    }
    if (returning) this.returnPoint = null
    else
      this.returnPoint ??= {
        x: this.p.x,
        y: this.p.y,
        a: this.p.a,
        deck: this.p.deck,
      }
    this.excursion = null
    this.relocate(target, this.p.onFoot || !!this.p.boat)
    clearArrival(this.visitors, this.p)
    this.onEvent('checkpoint', returning ? 'Back on route' : target.name)
  }
  // Drop a pin on the nearest street, or pass null to remove it.
  setWaypoint(q) {
    if (this.contract || this.match) return false
    const pin = q && pinStreet(q)
    if (q && !pin) return false
    if (pin && core(pin)) {
      const { i, j, dx, dy } = local(pin)
      pin.name =
        Math.abs(dx) > 1 && Math.abs(dy) > 1
          ? pin.y < parkBottom
            ? 'Central Park'
            : 'Broadway'
          : Math.abs(dx) < Math.abs(dy)
            ? pin.y < parkBottom
              ? { 0: 'Columbus Ave', 1: 'Central Park West' }[i] || '5th Ave'
              : streets[i]
            : street(j)
    }
    this.waypoint = pin || null
    this.findBay = false
    this.vitals.track = null
    return true
  }
  get jobCount() {
    return jobs.length
  }
  get bayRoute() {
    const { x, y, deck } = this.p
    const old = this.bayCache
    if (!old || x !== old.x || y !== old.y || deck !== old.deck) {
      this.bayCache = { x, y, deck, path: serviceRoute(this.p, streetRoute) }
    }
    return this.bayCache.path
  }
  get goal() {
    if (this.ferry) return ferryGoal(this.ferry)
    if (this.fight || this.dispute?.phase === 'approach') return null
    if (this.rescue) return rescueGoal(this.rescue)
    if (this.boostRun) return boostGoal(this)
    if (this.shuttle) return nextStop(this.shuttle)
    if (this.taxi) return taxiGoal(this.taxi)
    if (this.contract) return targetPoint(this)
    if (this.vitals.track) return tracked(this)
    if (this.encounters.active) return sceneGoal(this)
    if (drivingTow(this)) return towGoal(this)
    if (this.hitched) return destination(this.hitched).bay
    if (this.waypoint && !this.room && !this.p.boat) return this.waypoint
    if (
      this.done ||
      this.returnPoint ||
      this.room ||
      this.p.boat ||
      !core(this.p)
    )
      return null
    return point(...jobs[this.job][this.stop])
  }
  get total() {
    return jobs[this.job]?.length || 0
  }
  get done() {
    return this.job === jobs.length
  }
  get phase() {
    if (this.rescue) return rescueTask(this.rescue)
    if (this.boostRun) return boostTask(this)
    if (this.getaway)
      return this.p.onFoot
        ? 'Escape on foot or take a car'
        : this.airUnit?.locked
          ? 'Lose the searchlight'
          : 'Lose the patrols'
    if (this.shuttle) return nextStop(this.shuttle).name
    if (this.taxi) return taxiTask(this)
    if (this.contract) return task(this).label
    if (this.p.boat) return 'Explore the waterfront'
    if (!core(this.p) || this.excursion)
      return 'Explore ' + (core(this.p) ? this.excursion : district(this.p))
    if (this.returnPoint) return 'Explore Central Park'
    if (this.done) return 'Free drive'
    if (!this.stop) return 'Pick up the package'
    if (this.stop === this.total - 1) return 'Deliver the package'
    return 'Reach the checkpoint'
  }
  get bonus() {
    return this.stop ? Math.max(0, 500 - Math.floor(this.elapsed) * 10) : 0
  }
  advance() {
    if (
      drivingTow(this) ||
      this.hitched ||
      this.contract ||
      this.shuttle ||
      this.taxi ||
      this.rescue ||
      this.boostRun ||
      this.vitals.track ||
      this.encounters.active
    )
      return
    if (this.waypoint) {
      // Courier progress waits until the pin is reached or removed.
      if (this.goal === this.waypoint && dist(this.p, this.goal) < arrival) {
        this.waypoint = null
        this.onEvent('checkpoint', 'You have arrived')
      }
      return
    }
    if (!this.goal || dist(this.p, this.goal) > 68) return
    if (++this.stop === this.total) {
      const cash = 500 * (this.job + 1) + this.bonus
      earn(this, cash, 'Delivery')
      this.job++
      this.stop = 0
      const restored = Math.min(this.p.damage || 0, 40)
      if (restored) {
        this.p.damage -= restored
        this.p.blaze = null
      }
      this.onEvent(
        'delivery',
        'Delivered  +$' +
          cash +
          (restored ? '  ·  +' + restored + '% condition' : ''),
      )
      if (this.done) this.finished = true
    } else if (this.stop === 1) {
      this.elapsed = 0
      this.onEvent('pickup', 'Package collected')
    } else {
      this.p.boost = 100
      this.onEvent('checkpoint', 'Checkpoint  ·  Nitro refilled')
    }
  }
  alertPolice(message) {
    this.heat = Math.min(maxHeat, this.heat + 1)
    report(this)
    this.cooldown = this.cooldownMax = 12
    this.onEvent('heat', message)
  }
  strike(x, y, impact, traffic = false, shared = traffic) {
    if (impact < 60 || this.invincible > 0) return
    this.invincible = 0.5
    const previous = this.p.damage
    const guard = powered(this, 'guard')
    if (!guard) dent(this.p, impact, shared)
    ignite(this, this.p, previous, impact)
    if (this.p.damage >= 100) this.p.beacon = false
    const excess = impact - (shared ? 320 : 185)
    if (!guard && excess > 0) hurt(this, Math.min(46, Math.ceil(excess * 0.18)))
    if (this.contract) this.contract.hits++
    if (this.rescue?.loaded) this.rescue.hits++
    if (this.rescue?.kind === 'patrol') this.rescue.clean = false
    if (this.taxi?.riding) this.taxi.hits++
    this.shake = Math.min(8, impact / 50)
    for (let i = 0; i < 16; i++) {
      const r = this.rng() * 6.28,
        speed = this.rng() * 185
      this.sparks.push({
        x,
        y,
        vx: Math.cos(r) * speed,
        vy: Math.sin(r) * speed,
        life: 0.15 + this.rng() * 0.35,
      })
    }
    if (traffic && impact > 98) {
      this.alertPolice('Police alerted  ·  Keep moving')
    }
    if (this.p.blaze)
      this.onEvent('hit', 'Engine fire  ·  Exit car or request a tow')
    else if (!traffic || impact <= 98)
      this.onEvent(
        'hit',
        condition(this.p) === 0
          ? 'Engine out  ·  Exit or request a tow'
          : condition(this.p) <= 30
            ? 'Engine damaged  ·  Nitro offline'
            : undefined,
      )
  }
  move(dt, keys) {
    const p = this.p
    const prevX = p.x,
      prevY = p.y,
      prevAngle = p.a
    const trailer = this.contract?.trailer || this.hitched || this.towed
    const towing = !!trailer
    const coupling = !!this.contract?.trailer && !this.contract.step
    const low = towing && keys.has('boost')
    const tune = specs(p)
    const health = condition(p),
      disabled = health === 0
    const gas = !disabled && keys.has('up'),
      brake = !disabled && keys.has('down'),
      slide = disabled || keys.has('brake')
    const turn = coupling
      ? 0
      : Number(keys.has('right')) - Number(keys.has('left')) || keys.steer || 0
    let f = p.vx * Math.sin(p.a) - p.vy * Math.cos(p.a)

    const boost =
      !towing &&
      health > 30 &&
      p.air === 0 &&
      keys.has('boost') &&
      gas &&
      p.boost > 0 &&
      !slide
    p.boost = powered(this, 'rush')
      ? 100
      : clamp(
          p.boost +
            dt *
              (boost
                ? this.parts.includes('nitro')
                  ? -22
                  : -33
                : keys.has('boost')
                  ? 0
                  : 9),
          0,
          100,
        )
    p.boosting = boost
    if (p.air === 0) {
      const initialSpeed = f
      p.braking = slide || (brake && f >= -2) || (gas && f < 0)
      if (disabled && Math.abs(f) < 3) f = 0
      else if (slide)
        f *= Math.exp(-(this.parts.includes('brakes') ? 2.97 : 2.2) * dt)
      else if (gas)
        f +=
          dt *
          (f < 0
            ? 470
            : (boost ? 420 : 216) *
              tune.power *
              (this.parts.includes('turbo') ? 1.15 : 1))
      else if (brake) f -= dt * (f > 0 ? 490 * tune.brake : 149)
      else f -= sign(f) * Math.min(Math.abs(f), dt * 39)
      // Resolve gravity along the road. Keep the parking brake engaged at rest.
      if (p.ground > 0 && (Math.abs(f) > 5 || gas || brake)) {
        const slope = grade(p)
        const push = (dt * 145 * slope) / Math.hypot(1, slope)
        f = !gas && !brake && Math.abs(f) < Math.abs(push) ? 0 : f - push
      }
      f = clamp(
        f * Math.exp(-dt * 0.26),
        -145,
        boost
          ? 540 + (tune.speed - 365) * 0.55
          : Math.max(
              health <= 30 ? 180 : tune.speed,
              Math.min(initialSpeed, f) - dt * 35,
            ),
      )
      if (
        !towing &&
        f < 0 &&
        ((freeTruck(this) && nearestCargo(this, 135)) ||
          (drivingTow(this) && localCar(this)))
      )
        f = Math.max(f, -45)
      if (towing) {
        // Straight reverse during pickup. Low gear decelerates progressively.
        const limit = coupling ? 0 : low ? 62 : tune.speed
        f = clamp(
          f,
          -(coupling ? 44 : low ? 35 : 63),
          Math.max(limit, initialSpeed - dt * 300),
        )
        if (Math.abs(f) < 3 && slide) f = 0
      }
      // Keep steering available when the front bumper is pressed against a wall.
      const steer = towing
        ? Math.min(1, Math.abs(f) / 104)
        : clamp(Math.abs(f) / 42, gas || brake ? 0.58 : 0, 1)
      const direction =
        Math.abs(f) < 12 && brake ? -1 : Math.abs(f) < 12 && gas ? 1 : sign(f)
      p.a +=
        dt *
        turn *
        tune.steer *
        (slide && !towing
          ? 4.45
          : 3.12 - Math.min(1, Math.abs(f) / 370) * 0.92) *
        steer *
        direction
      const fx = Math.sin(p.a),
        fy = -Math.cos(p.a)
      const side =
        (p.vx * -fy + p.vy * fx) *
        Math.exp(-dt * tune.grip * (slide && !towing ? 2.45 : 10))
      p.vx = fx * f - fy * side
      p.vy = fy * f + fx * side
      if ((slide || Math.abs(side) > 53) && p.speed > 55) {
        for (const d of [-9, 9]) {
          const x = p.x - fx * 16 - fy * d,
            y = p.y - fy * 16 + fx * d
          this.tracks.push({
            x,
            y,
            deck: p.deck,
            x2: x + p.vx * dt,
            y2: y + p.vy * dt,
            t: this.clock,
          })
        }
      }
    } else p.braking = false
    p.x += dt * p.vx
    p.y += dt * p.vy
    const x = p.x,
      y = p.y
    const blocker =
      towing && touchesParked(p, this.traffic, prevX, prevY, prevAngle)
    const parked =
      blocker ||
      touchesParked(
        p,
        this.parked,
        prevX,
        prevY,
        prevAngle,
        this.hitched || this.towed,
      ) ||
      touchesParked(p, this.responders, prevX, prevY, prevAngle) ||
      touchesParked(p, this.patrols, prevX, prevY, prevAngle) ||
      (this.tail &&
        touchesParked(p, this.tail.cars, prevX, prevY, prevAngle)) ||
      (this.support &&
        touchesParked(p, [this.support.car], prevX, prevY, prevAngle))
    if (parked) {
      if (!this.match && this.invincible <= 0 && parked.cargoId == null) {
        const previous = parked.damage || 0
        dent(parked, p.speed)
        if (parked.parked) ignite(this, parked, previous, p.speed)
        else if (blocker && stopWreck(this, blocker, p.speed))
          displace(this, blocker, constrain, true)
      }
      p.x = prevX
      p.y = prevY
      p.a = prevAngle
      this.strike(
        x,
        y,
        p.speed,
        !!blocker || (this.match?.patrols && this.patrols.includes(parked)),
      )
      p.speed = p.vx = p.vy = 0
      return
    }
    const wasOnDeck = p.deck
    if (!constrain(p)) {
      p.deck = wasOnDeck
      // No room to rotate in a tight gap between buildings.
      p.x = prevX
      p.y = prevY
      p.a = prevAngle
    }
    const push = Math.hypot(p.x - x, p.y - y)
    if (push > 1e-6) {
      const nx = (p.x - x) / push,
        ny = (p.y - y) / push
      const impact = Math.max(0, -p.vx * nx - p.vy * ny)
      this.strike(x, y, impact)
      p.vx += 1.17 * impact * nx
      p.vy += 1.17 * impact * ny
    }
    if (
      towing &&
      !coupling &&
      !moveLoad(this, constrain, trailer, this.towed ? lift : undefined)
    ) {
      Object.assign(p, {
        x: prevX,
        y: prevY,
        a: prevAngle,
        deck: wasOnDeck,
        vx: 0,
        vy: 0,
      })
    }
    p.speed = Math.hypot(p.vx, p.vy)
  }
  trafficStep(dt, peer = null) {
    const p = this.p
    const scene = this.encounters.active
    const pedestrians = this.encounters.drivers.length
      ? this.encounters.drivers
          .filter((d) => d.age < 1.3 || d === this.reclaim?.driver)
          .map((d) => ({ ...d, onFoot: true }))
      : []
    if (this.dispute && this.dispute.phase !== 'fight')
      pedestrians.push({ ...this.dispute.driver, onFoot: true })
    if ((scene?.pocket || scene?.ride) && scene.stage !== 'drive')
      pedestrians.push({ ...scene.runner, onFoot: true })
    if (scene?.theft) {
      if (scene.stage === 'run' || scene.stage === 'door')
        pedestrians.push({ ...scene.runner, onFoot: true })
      else pedestrians.push({ ...scene.owner, onFoot: true })
    }
    const response = scene?.response
    const unit = response?.unit
    const waiting = response?.phase === 'held'
    const held =
      this.rescue?.kind === 'patrol' && this.rescue.stage === 'stop'
        ? this.rescue.car
        : (scene?.stage !== 'drive' ||
            response?.phase === 'brake' ||
            waiting) &&
          scene?.car
    const streetCars = this.traffic.filter((car) => car.segment)
    for (const c of streetCars) {
      if (!c.curb?.trip) continue
      const o = outsideDriver(c, this.runners)
      if (o) pedestrians.push(o)
    }
    const patrols = this.patrols
    let stopped =
      this.tail || this.support || patrols.length || this.responders.length
        ? this.parked.concat(
            patrols.filter((c) => c.speed < 18),
            this.responders.filter((c) => c.speed < 18),
            this.tail?.cars || [],
            this.support ? [this.support.car] : [],
          )
        : this.parked
    if (this.contract?.trailer)
      stopped = stopped.concat(sections(this.contract.trailer))
    if (this.parked.some((c) => c.cargoId != null))
      stopped = stopped.flatMap((c) => (c.cargoId == null ? [c] : sections(c)))
    const second = peer && peer.p.air <= 12 ? peer.p : null
    const drivers = second ? [p, second] : [p]
    // Give civilian drivers the same warning for either player's siren and
    // both active fleets. Patrol lights are implicit, even in older saves.
    let sirens = unit ? this.responders.concat(unit) : this.responders
    if (second?.beacon) sirens = sirens.concat(second)
    if (patrols.length)
      sirens = sirens.concat(
        patrols
          .filter((c) => c.speed >= 25 && !c.officer && !c.holding)
          .map((c) => ({ ...c, beacon: true })),
      )
    const obstacles = second ? stopped.concat(second) : stopped
    const sources = sirens.filter((o) => o.beacon)
    for (const driver of drivers)
      if (
        (driver.beacon || driver.hornUntil > this.clock) &&
        !sources.includes(driver)
      )
        sources.push(driver)
    const shoulders =
      sources.length || streetCars.some((c) => c.yielding)
        ? stopped.concat(streetCars.filter((c) => c.curb))
        : stopped
    const marked = this.rescue?.car
    const vans =
      this.blockade || this.peer?.blockade
        ? patrols.filter((o) => o.holding)
        : []
    const bus = this.shuttle?.car
    stepCrosswalks(this, peer, streetCars, stopped)
    if (bus) rideBus(this, dt, streetCars, stopped)
    const closed = this.contract?.job.bout != null ? this.contract.job : null
    if (this.partner?.onFoot) pedestrians.push(this.partner)
    if (this.fight && !closed)
      for (const o of this.fight.actors)
        if (o.health) pedestrians.push({ ...o, onFoot: true })
    if (this.fight?.clash)
      pedestrians.push({ ...this.fight.clash.ally, onFoot: true })
    if (this.clash)
      for (const o of this.clash.actors)
        if (o.health) pedestrians.push({ ...o, onFoot: true })
    // Street cars come up in the same order here as in the table. Refresh
    // each row once its car has finished moving.
    const table = streetTable.fill(streetCars)
    let row = -1
    for (const c of this.traffic) {
      if (row >= 0) table.refresh(row)
      if (c === streetCars[row + 1]) row++
      if (c === this.disabledTraffic) continue
      if (c.highBeamUntil) {
        const left = c.highBeamUntil - this.clock
        c.highBeam = left > 0.31 || (left > 0 && left < 0.16)
        if (left <= 0) delete c.highBeamUntil
      }
      if (c.localBus && busHolding(c, dt)) {
        if (!bus) this.trafficContact(c)
        continue
      }
      if (
        closed &&
        Math.abs(c.x - closed.x) < 155 &&
        Math.abs(c.y - closed.y) < 155 &&
        dist(c, closed) < 151
      ) {
        c.speed = 0
        c.braking = true
        continue
      }
      // Grid lanes and Broadway use their own motion models. Slow down
      // before reaching a van, leaving the opposite lanes moving.
      let limit = Infinity
      if (
        !c.servicePath &&
        !c.bypass &&
        !c.corner &&
        (sources.length || c.yielding)
      )
        limit = makeWay(
          c,
          this.clock,
          sources,
          drivers,
          shoulders,
          c.segment ? c.d * lane(c.segment, c.d) : c.side,
          c === marked || c === scene?.car || c === held,
        )
      if (!c.segment && !c.road)
        for (const v of vans) {
          if (
            Math.abs(v.x - c.x) > 170 ||
            Math.abs(v.y - c.y) > 170 ||
            !sameLevel(v, c)
          )
            continue
          const dx = v.x - c.x,
            dy = v.y - c.y,
            s = Math.sin(c.a),
            u = Math.cos(c.a)
          const ahead = dx * s - dy * u
          if (ahead > 0 && Math.abs(dx * u + dy * s) < 36)
            limit = Math.min(limit, Math.sqrt(230 * Math.max(0, ahead - 45)))
        }
      const yielding = p.onFoot && mustYield(c, p)
      // A runner can step inside the normal braking envelope from the side.
      if (
        yielding &&
        !this.match &&
        p.speed > 60 &&
        c.speed > 60 &&
        this.invincible <= 0 &&
        clearance(p.x, p.y, c) < 7
      ) {
        hurt(this, Math.round(c.speed / 4))
        this.shake = 5
        this.invincible = 1
        this.onEvent('hit', 'Clipped by traffic')
      }
      if (
        (!c.parked &&
          pedestrians.length &&
          pedestrians.some((o) => mustYield(c, o))) ||
        yielding ||
        (second?.onFoot && mustYield(c, second)) ||
        (!c.bypass &&
          stopped.length &&
          stopped.some((car) => mustYield(c, car)))
      ) {
        c.speed = 0
        c.braking = true
      } else if (c.corner) {
        const target =
          cornerBlocked(c, drivers, stopped) ||
          c === held ||
          (waiting && c === unit)
            ? 0
            : Math.min(c.pace, turnSpeed(c.corner.route.turn))
        c.braking = target < c.speed - 1 || target < 4
        c.speed =
          target === 0
            ? 0
            : c.speed + clamp(target - c.speed, -dt * 230, dt * 76)
        followCorner(c, c.speed * dt)
      } else if (c.segment) {
        const turn = c.turn
        driveSegment(
          c,
          dt,
          bus || p,
          this.clock,
          streetCars,
          obstacles,
          sirens,
          c === held || (waiting && c === unit),
          this.crosswalks,
          limit,
          second,
          this.runners,
          table,
        )
        if (c.queued?.driver) signalBlocker(this, c, streetCars)
        if (c.localBus) checkStop(c)
        if (turn && !c.turn) observeTurn(this, c, turn)
      } else if (c.road) {
        const { road, d } = c
        c.progress = (c.progress + road.length + dt * d * c.speed) % road.length
        Object.assign(c, alongRoad(road, c.progress, d * 19))
        if (d < 0) c.a += Math.PI
        c.speed = Math.min(105, c.speed + dt * 60)
      } else if (c.diagonal && c.vertical !== false)
        driveBroadway(this, c, dt, drivers, stopped, limit)
      else {
        const axis = c.vertical ? 'y' : 'x',
          gap = c.vertical ? H : W,
          end = c.vertical
            ? ENDY
            : c.axis > parkTop && c.axis < parkBottom
              ? W
              : ENDX,
          start = c.vertical
            ? c.axis === 2 * W || c.axis === 3 * W
              ? parkBottom
              : parkTop
            : 0
        const cross = Math.round(c[axis] / gap)
        const red =
          verticalRed(
            this.clock,
            cross,
            Math.round(c.axis / (c.vertical ? W : H)),
          ) === c.vertical
        const stopAt = (cross * gap - c[axis]) * c.d - (c.vertical ? 153 : 168)
        let priority = false
        if ((p.beacon || sirens.length) && stopAt >= 0 && stopAt < 120) {
          const x = c.vertical ? c.axis : cross * gap,
            y = c.vertical ? cross * gap : c.axis
          priority =
            crossingSiren(c, p, x, y) ||
            sirens.some((unit) => crossingSiren(c, unit, x, y))
        }
        const pace = c === unit ? 140 : c.pace
        const plan = approachGrid(
          this,
          c,
          cross,
          stopAt,
          drivers,
          stopped,
          c === unit ||
            c === held ||
            c.diagonal ||
            c === marked ||
            c === scene?.car ||
            this.contract?.job.hits ||
            this.contract?.job.freight != null,
          red || priority,
        )
        const wait =
          plan?.blocked || ((red || priority) && stopAt >= 0 && stopAt < 120)
        let target = pace
        if (wait) target = Math.min(pace, Math.sqrt(360 * stopAt))
        else if (plan?.route.turn)
          target = Math.min(
            pace,
            Math.sqrt(turnSpeed(plan.route.turn) ** 2 + 300 * stopAt),
          )
        let broadway = Infinity
        if (
          !c.vertical &&
          c.axis >= parkBottom &&
          (c.axis <= north * H || c.axis >= south * H)
        ) {
          broadway = broadwayStop(this, c)
          target = Math.min(target, Math.sqrt(360 * broadway))
        }
        const ahead = gapAhead(c, stopAt < 0)
        if (ahead < 102)
          target = Math.min(target, Math.max(0, (ahead - 53) * 2.6))
        for (const p of drivers) {
          const ahead = (p[axis] - c[axis]) * c.d
          if (
            ahead > 0 &&
            ahead < 116 &&
            Math.abs(c.vertical ? c.x - p.x : c.y - p.y) < 23
          )
            target = Math.min(
              target,
              Math.max(0, (ahead - (p.onFoot ? 40 : 54)) * 2),
            )
        }
        target = Math.min(target, limit)
        if (c === held || (waiting && c === unit)) target = 0
        c.braking = target < c.speed - 1 || target < 4
        c.speed += clamp(target - c.speed, -dt * 230, dt * 76)
        if (dt * c.speed >= broadway && (!wait || broadway < stopAt)) {
          c[axis] = diagonalX(c.axis) - c.d * streetBar
          c.speed = 0
        } else if (wait && dt * c.speed >= stopAt) {
          c[axis] = cross * gap - c.d * (c.vertical ? 153 : 168)
          c.speed = 0
        } else if (plan?.route.turn && !wait && dt * c.speed > stopAt) {
          startCorner(c, plan, dt * c.speed - stopAt)
        } else
          c[axis] +=
            (c.yielding ? steerAside(c, dt * c.speed) : dt * c.speed) * c.d
        const min = start + (start === parkBottom ? -48 : -250)
        const max = end + (end === W ? 48 : 250)
        if (c.diagonal) finishBroadway(this, c, drivers, stopped)
        else if (c[axis] > max) c[axis] = min
        else if (c[axis] < min) {
          if (end === W && c.d < 0) returnFromWest(this, c, min)
          else c[axis] = max
        }
        // Bend the approach lanes around Columbus Circle's central island.
        if (
          (c.vertical && c.axis === W) ||
          (!c.vertical && c.axis === parkBottom)
        ) {
          const t = Math.max(
            -1,
            Math.min(1, (c[axis] - (c.vertical ? parkBottom : W)) / 190),
          )
          const dir = (c.vertical ? -1 : 1) * c.d
          const extra = 94 - c.side * 0.81
          c[c.vertical ? 'x' : 'y'] =
            c.axis + dir * (c.side + extra * (1 - t * t) ** 2)
          const bend = dir * ((-4 * extra * t * (1 - t * t)) / 190)
          c.a =
            (c.vertical ? (c.d < 0 ? 0 : Math.PI) : (c.d * Math.PI) / 2) +
            (c.vertical ? -1 : 1) * Math.atan(bend)
          if (
            c.vertical &&
            c.d < 0 &&
            c.y >= parkBottom &&
            c.y < parkBottom + 1280
          )
            approachWidth(c)
        }
        if (
          !this.contract &&
          !c.corner &&
          c.vertical &&
          c.d === -1 &&
          c.side === 66
        )
          passYard(c)
        if (c.slide) {
          const lateral = c.vertical ? 'x' : 'y'
          c.slide *= Math.exp(-dt * 1.35)
          c[lateral] =
            (c.yardOffset || 0) +
            c.axis +
            (c.vertical ? -1 : 1) * c.d * c.side +
            c.slide
        }
        if (c.yielding) sidePose(c)
      }
      if (!bus) {
        this.trafficContact(c)
        peer?.trafficContact(c)
      }
    }
    if (this.disabledTraffic) {
      const c = this.disabledTraffic
      this.disabledTraffic = null
      const i = this.traffic.indexOf(c)
      if (i >= 0) this.traffic.splice(i, 1)
      const j = c.lane?.indexOf(c)
      if (j >= 0) c.lane.splice(j, 1)
    }
  }
  trafficContact(c) {
    const p = this.p
    // Nearly every car is nowhere near. Rule those out before anything else.
    if (Math.abs(c.x - p.x) > 44 || Math.abs(c.y - p.y) > 44) return
    if (
      p.boat ||
      p.onFoot ||
      p.air > 12 ||
      !this.playing ||
      this.invincible > 0 ||
      dist(c, p) > 44 ||
      !sameLevel(p, c)
    )
      return
    // Two offset discs per car keep side-by-side passes tight.
    let hit = false
    for (let i of [-11, 11])
      for (let j of [-10, 10]) {
        const dx = p.x + Math.sin(p.a) * i - c.x - Math.sin(c.a) * j
        const dy = p.y - Math.cos(p.a) * i - c.y + Math.cos(c.a) * j
        if (dx * dx + dy * dy < 21 * 21) hit = true
      }
    if (hit) {
      const impact = Math.hypot(
        p.vx - Math.sin(c.a) * c.speed,
        p.vy + Math.cos(c.a) * c.speed,
      )
      if (impact > 40) {
        if (!this.match) dent(c, impact, true)
        this.strike(
          (p.x + c.x) / 2,
          (p.y + c.y) / 2,
          impact,
          p.speed > 90,
          true,
        )
        if (stopWreck(this, c, impact)) {
          displace(this, c, constrain, true)
          p.vx *= 0.28
          p.vy *= 0.28
          return
        }
        if (
          protest(this, c, impact) ||
          c.diagonal ||
          c.road ||
          c.segment ||
          c.corner
        ) {
          p.vx *= 0.43
          p.vy *= 0.43
          c.speed *= 0.23
          return
        }
        if (c.yielding) {
          delete c.yielding
          c.a = c.vertical ? (c.d < 0 ? 0 : Math.PI) : (c.d * Math.PI) / 2
          c.indicator = 0
        }
        const axis = c.vertical ? 'x' : 'y'
        const away = sign(p[axis] - c[axis]) || 1
        const edge = (c.vertical ? RX : RY) - 12
        c.slide =
          clamp(c[axis] - c.axis - away * 23, -edge, edge) -
          (c.vertical ? -1 : 1) * c.d * c.side
        p.vx *= 0.45
        p.vy *= 0.45
        p[c.vertical ? 'vx' : 'vy'] += away * 63
        c.speed *= 0.23
      }
    }
  }
  pursuit(dt) {
    return pursue(this, dt, route, constrain)
  }
  step(dt, keys) {
    if (this.contract?.result || !this.vitals.lives || choosing(this.contract))
      return
    if (this.contract?.job.bout != null) {
      if (this.arriving) stream(this)
      return tickBout(this, dt, keys, constrain, endContract)
    }
    if (
      this.contract &&
      !this.contract.started &&
      !keys.size &&
      !this.room &&
      !this.p.marked
    )
      return
    if (
      (this.contract?.job.turf != null ||
        this.contract?.lights ||
        this.contract?.overtime) &&
      !this.contract.started &&
      !keys.has('up')
    )
      return
    if (this.contract?.trailer && !this.contract.started && !keys.has('down'))
      return
    const booking = this.simulate(dt, keys)
    tickPower(this)
    tickFootPower(this)
    tickPresses(this)
    if (booking && this.vitals.health) {
      if (this.rescue) endCall(this, null)
      if (this.boostRun) cancelBoost(this, 'Busted · Boost run failed')
      release(this, booking)
      return
    }
    if (this.shuttle) tickBus(this, dt, constrain)
    else if (this.waitingBus) checkBoarding(this)
    stunt(this, dt)
    tickJump(this)
    tickDispute(this, dt, constrain)
    tickScene(this, dt, keys, constrain)
    if (this.partner) tickPartner(this, dt, constrain)
    if (!this.contract && !tickClash(this, dt, keys, constrain) && !this.tail)
      streetFight(this, dt, keys, constrain, dispatchMedic)
    tickFires(this, dt, keys, constrain)
    tickResponders(this, dt, route, constrain)
    if (this.rescue) tickCall(this, dt, keys)
    if (this.boostRun) tickBoost(this, dt, route, constrain)
    if (!this.contract) tickCrews(this, dt, route, constrain)
    if (this.contract) tickContract(this, dt)
    else if (!this.vitals.health) recoverAtClinic(this)
    else {
      crewService(this, dt)
      collect(this)
      collectReel(this)
      if (this.taxi) tickTaxi(this, dt, route)
    }
  }
  simulate(dt, keys) {
    this.clock += dt
    if (this.room) {
      stepRoom(this, dt, keys)
      return
    }
    if (this.shuttle?.car) {
      stream(this)
      this.trafficStep(dt)
      return
    }
    if (this.p.boat) {
      if (this.ferry) tickFerry(this, dt, keys)
      else {
        const { x, y } = this.p
        helm(this.p, dt, keys)
        tickHarbor(this, dt, { x, y })
      }
      stream(this)
      this.trafficStep(dt)
      return
    }
    stageYards(this)
    if (this.nextStream <= this.clock) streamBuses(this)
    stream(this)
    if (keys.has('up') || keys.has('down')) this.playing = true
    this.invincible -= dt
    this.shake *= Math.exp(-dt * 9)
    if (
      this.stop &&
      !this.hitched &&
      !drivingTow(this) &&
      !this.returnPoint &&
      !this.shuttle &&
      !this.taxi &&
      !this.rescue &&
      !this.boostRun
    )
      this.elapsed += dt
    if (this.p.onFoot) walk(this, dt, keys, constrain)
    else this.move(dt, this.exiting ? braking : keys)
    if (this.contract?.trailer || this.hitched || this.towed) {
      // The loaded rig remains grounded even on steep park or bridge detours.
      bridgeLevel(this.p)
      this.p.ground = terrainHeight(this.p)
    } else if (!this.p.onFoot && !climb(this, dt) && suspension(this.p, dt)) {
      this.shake = Math.max(this.shake, 3.8)
      this.onEvent('hit')
    }
    if (this.exiting && !this.p.air && this.p.speed < 15) this.exitVehicle()
    moveVisitors(this.visitors, this.p, dt)
    if (
      updateContacts(
        this.contacts,
        this.runners,
        this.p,
        this.clock,
        dt,
        this.crosswalks,
        this.encounters.active?.pedestrian,
        this.traffic,
      )
    ) {
      abandonCurbCars(this)
      // One alert for a cluster, with every new impact extending pursuit.
      this.shake = Math.max(this.shake, Math.min(5, 1.8 + this.p.speed * 0.011))
      if (!this.heat || this.clock - this.lastPedestrianHit > 0.65) {
        this.alertPolice('Pedestrian hit  ·  Police in pursuit')
      }
      if (this.contract?.trailer) this.contract.hits++
      this.lastPedestrianHit = this.clock
      if (!this.contract) dispatchMedic(this, constrain)
      this.cooldown = this.cooldownMax = 12
    }
    this.trafficStep(dt)
    if (!this.vitals.health) return
    const booking = this.pursuit(dt)
    if (booking && !this.contract && !this.match) return booking
    if (this.clock >= this.resetUntil) this.advance()
    this.tracks = this.tracks.filter((t) => this.clock - t.t < 6)
    for (const s of this.sparks) {
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.life -= dt
    }
    this.sparks = this.sparks.filter((s) => s.life > 0)
  }
}
