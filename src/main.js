import { canPunch } from './scuffle.js'
import { useFootPower } from './foot-powers.js'
import { backCrew, canBack, visitClash } from './clashes.js'
import { fleet, borrowUnit } from './fleet.js'
import { reportTheft } from './street-response.js'
import { watchedTheft } from './beat.js'
import { jumpHUD } from './jump-view.js'
import { inCar, openTuner, ticker } from './tuner-view.js'
import { cycle, stations as fmStations, tuned } from './dial.js'
import { reception } from './receiver.js'
import { patrolHint } from './traffic-patrol-view.js'
import { maxHeat } from './roadblock.js'
import { remainingFire } from './fire.js'
import { extractions } from './extraction.js'
import { visitExtraction } from './encounters.js'
import {
  drivingTow,
  useLift,
  dispatchTow,
  localCar,
  aligned,
  nextCall,
  wrecker,
  customer,
} from './tow.js'
import {
  yards,
  freeTruck,
  nearestCargo,
  readyToHitch,
  destination,
  parkedInBay,
  useHitch,
  findTruck,
} from './yards.js'
import { carrier, freightPrompt } from './freight.js'
import {
  locals,
  boardLocal,
  takeControls,
  departures,
  localAvailable,
  requestPlatform,
  trainMotion,
} from './rail.js'
import { railHUD, railPause } from './rail-view.js'
import { openFerry, ferryHUD } from './ferry-view.js'
import { ferries } from './harbor.js'
import { searching, sprayTime, switchTime, canSwitch } from './search.js'
import { carCalls } from './car-calls.js'
import { honk } from './reclaim.js'
import { openReels, trialHUD, studio } from './reel-view.js'
import { arcade, nextChip } from './overtime.js'
import { arcadeHUD } from './overtime-view.js'
import { beginOvertime, beginCut } from './dispatch.js'
import { localPlay } from './duo-view.js'
import { timeLeft, cycleTarget, shiftRewards } from './lights.js'
import { lightsHUD } from './lights-view.js'
import { activate, powers } from './powers.js'
import { openPhones, openOffers } from './phone-view.js'
import { localPhone, unlockedPhone, choosing, chooseDeal } from './phones.js'
import { driversHUD } from './crew-drive-view.js'
import { atStop } from './shuttle.js'
import { openBus, busHUD } from './shuttle-view.js'
import { insideGarage, door, visitWorks, startCar } from './lockup.js'
import { garageHUD } from './lockup-view.js'
import { station as radioStation, scoreHUD } from './radio-view.js'
import {
  scenes,
  visitScene,
  visitPocket,
  visitTheft,
  visitRide,
  keepBag,
} from './encounters.js'
import { streetHUD } from './encounter-view.js'
import { specs, atlas } from './models.js'
import { canScout } from './salvage.js'
import { applyControl, beginRace, districts, offerCar } from './turf.js'
import { turfHUD } from './turf-view.js'
import {
  setupVitals,
  vitalsHUD,
  openSupplies,
  shiftOver,
} from './recovery-view.js'
import { startRaid, cancelBoost, canBoost } from './boost.js'
import { boutHUD } from './bout-view.js'
import { beginBout } from './bouts.js'
import { startCall, endCall, takePatrol } from './medic.js'
import { rescueHUD } from './medic-view.js'
import { boostHUD } from './boost-view.js'
import { supplies } from './recovery.js'
import { scrapPlots } from './island.js'
import { usePress, visitPress } from './press.js'
import { pressHUD } from './press-view.js'
import { precincts, visitBay } from './precincts.js'
import { precinctHUD, updateBays } from './precinct-view.js'
import { getaways, startGetaway, arrestTime } from './pursuit.js'
import './pursuit.css'
import { openTaxi } from './taxi-view.js'
import { isCab, tip } from './taxi.js'
import { openShop, conditionHUD } from './service-view.js'
import { bays, atBay } from './service.js'
import {
  begin,
  beginChapter,
  beginFreight,
  beginPhone,
  beginEpisode,
  crews,
  task,
} from './dispatch.js'
import { openBoard, closeBoard } from './dispatch-view.js'
import { saves, career } from './saves.js'
import { showWelcome, manageSaves } from './save-view.js'
import {
  station,
  deckHeight,
  underSpan,
  core,
  district,
  nearest,
  squareAt,
} from './island.js'
import {
  sights,
  streetViews,
  stations,
  interiors,
  landing,
  docks,
} from './places.js'
import { board } from './inside.js'
import { elevation } from './terrain.js'
import { inPark, parkLocation, parkStops } from './park.js'
import { H, parkBottom } from './broadway.js'
import { onBroadway } from './broadway.js'
import './style.css'
import { Game, constrain, dist, local, street, streets, route } from './game.js'
import { loadCity } from './city.js'
import { Renderer, map, mapPoint } from './render.js'
import { Sound } from './audio.js'
import { weather } from './weather.js'
import { settings, change } from './settings.js'
import { openSettings } from './settings-view.js'
import { Pads, labels, navigate, openMenu, shortcuts } from './gamepad.js'

const el = (id) => document.getElementById(id)
const mini = el('mini').getContext('2d'),
  big = el('big').getContext('2d')
const sound = new Sound()
sound.sky = weather
const pads = new Pads()
const keys = new Set()
let game,
  duo,
  renderer,
  paused = false,
  notice = '',
  expiry = 0,
  driveTime = 0
const pad = (v) => String(v).padStart(2, '0')
let shift
let saveDue = 12,
  changed = false
function autosave() {
  if (!game || (game.contract?.result && !game.contract.result.paid)) return
  const available = saves.available
  if (!saves.write(game, shift) && available) {
    notice = saves.conflict
      ? 'Autosave changed in another tab · K to save separately'
      : 'Autosave unavailable · Check browser storage'
    expiry = game.clock + 5
  }
  saveDue = game.clock + 12
  changed = false
}
function saveCash(value) {
  career.cash = value
  autosave()
}
function restore(saved, manual = false) {
  Object.assign(career, saved.career)
  shift = saved.shift
  connect(saved.game)
  renderer.reset()
  acc = driveTime = expiry = 0
  keys.clear()
  paused = true
  el('menu').hidden = true
  renderer.draw(game, 0)
  hud()
  saveDue = game.clock + 12
  if (manual) {
    saves.claim()
    autosave()
  } else saves.last = saved.saved
  if (!game.vitals.lives) return finishShift()
  const welcome = () =>
    showWelcome(
      game,
      saved.saved,
      () => setPause(false),
      () => manageSaves(game, shift, welcome, (data) => restore(data, true)),
    )
  welcome()
}
const pinnable = () => !game.contract && !game.room?.local && !el('menu').hidden
function pinInfo(message) {
  const ready = pinnable()
  el('big').classList.toggle('pinnable', ready)
  el('mapKey').hidden = !ready
  el('clearPin').hidden = !game.waypoint
  write(
    'pinInfo',
    message ||
      (game.waypoint
        ? 'Pin · ' + game.waypoint.name
        : touchControls.matches
          ? 'Tap the map to drop a pin'
          : 'Click the map to drop a pin'),
  )
  map(big, game, 0, true)
}
function settingsMenu() {
  if (el('settings').open) return
  const wasPaused = paused,
    title = el('menuTitle').textContent
  // Come back to the same screen, whichever one Settings was opened from.
  const mode =
    game.contract || title === 'City map'
      ? 'map'
      : title === 'Shift complete'
        ? 'end'
        : 'pause'
  if (!wasPaused) setPause(true)
  el('menu').hidden = true
  openSettings(
    pads.list().length > 0,
    (name) => {
      if (name === 'volume') {
        sound.setVolume()
        if (sound.enabled) sound.event('button')
      }
      if (name === 'quality') renderer.quality.reset()
    },
    () => setPause(wasPaused, mode),
  )
}
function openSaves() {
  const wasPaused = paused
  if (!wasPaused) setPause(true, 'map')
  el('menu').hidden = true
  manageSaves(
    game,
    shift,
    () => setPause(wasPaused, game.contract ? 'map' : 'pause'),
    (data) => restore(data, true),
  )
}
function startJob(accept, id) {
  const run = new Game()
  if (!accept(run, career, id)) return false
  shift ??= game
  connect(run)
  renderer.reset()
  driveTime = expiry = 0
  return true
}
function reelMenu() {
  if (game.contract) return
  const wasPaused = paused
  setPause(true)
  el('menu').hidden = true
  openReels(game, (choice) => {
    if (choice) {
      if (choice.trial != null) startJob(beginCut, choice.trial)
      else {
        game.visitCity(choice.start)
        if (choice.marks) expiry = 0
        renderer.reset()
        driveTime = 0
        if (game.p.onFoot) game.onEvent('checkpoint', choice.hint)
      }
      autosave()
    }
    setPause(!choice && wasPaused)
    hud()
  })
}
function radioMenu(fromBoard = false) {
  if (!inCar(game) || el('tuner').open) return
  if (!fromBoard) {
    setPause(true, 'tuner')
  }
  openTuner(game, sound, toggleSound, autosave, () => {
    if (fromBoard) {
      sound.receiver?.update(null)
      const mute = el('dispatch').querySelector('[data-act=mix]')
      if (mute)
        mute.textContent = career.radio.muted ? 'Unmute music' : 'Mute music'
    } else setPause(false)
    hud()
  })
}
function phoneMenu(job) {
  if (game.contract) return
  const wasPaused = paused
  setPause(true)
  el('menu').hidden = true
  openPhones(game, career, job, (choice) => {
    if (choice) {
      if (job) startJob(beginPhone, choice.phone)
      else {
        game.visitCity(choice.start)
        renderer.reset()
        driveTime = 0
      }
      autosave()
    }
    setPause(!choice && wasPaused)
    hud()
  })
}
function interact(preferCar = false) {
  const job =
    game.p.onFoot &&
    !game.shuttle &&
    !preferCar &&
    !atStop(game) &&
    localPhone(game)
  if (job) phoneMenu(job)
  else game.useCar(preferCar)
}
function dispatch(turf = false) {
  if (game.ferry) return el('ferryMenu').onclick()
  if (game.shuttle) return el('shuttleMenu').onclick()
  setPause(true)
  el('menu').hidden = true
  openBoard(
    game,
    autosave,
    (op, i) => {
      if (op === 'tuner') return radioMenu(true)
      if (op === 'files')
        return manageSaves(game, shift, dispatch, (data) => restore(data, true))
      if (op === 'race' || op === 'bout') {
        const run = new Game()
        if (op === 'bout') {
          if (!beginBout(run, career, i)) return
        } else if (!beginRace(run, career, i.id, i.team)) return
        shift ??= game
        connect(run)
        renderer.reset()
        driveTime = expiry = 0
      } else if (op === 'tow') {
        if (dispatchTow(game, constrain)) {
          renderer.reset()
          driveTime = 0
        }
      } else if (op === 'yard') {
        findTruck(game, constrain)
        renderer.reset()
        driveTime = 0
      } else if (op === 'works') {
        if (visitWorks(game, constrain)) {
          renderer.reset()
          driveTime = 0
        } else
          game.onEvent(
            'button',
            'Workshop blocked · Choose another bay on the map',
          )
      } else if (op === 'visitPit') {
        const d = districts[i]
        game.visitCity({ ...d.pit, name: d.name + ' pit' })
        renderer.reset()
        driveTime = 0
      } else if (op === 'call' || op === 'beat') {
        if (op === 'beat' ? takePatrol(game, i) : startCall(game, i)) {
          renderer.reset()
          driveTime = 0
        }
      } else if (op === 'endCall') endCall(game)
      else if (op === 'raid') {
        if (startRaid(game, i)) {
          renderer.reset()
          driveTime = 0
        }
      } else if (op === 'abandon') cancelBoost(game)
      else if (
        [
          'play',
          'episode',
          'phone',
          'chapter',
          'cut',
          'freight',
          'stage',
        ].includes(op)
      ) {
        const accept = {
          play: begin,
          episode: beginEpisode,
          phone: beginPhone,
          chapter: beginChapter,
          freight: beginFreight,
          stage: beginOvertime,
          cut: beginCut,
        }
        if (!startJob(accept[op], i)) return
      } else if (op === 'leave' || op === 'restore') {
        connect(shift)
        shift = null
        renderer.reset()
        expiry = 0
      }
      game.money = career.cash
      autosave()
      if (op !== 'restore') {
        setPause(false)
        hud()
      }
      return game
    },
    renderer.sprites,
    turf === true,
  )
}
function start() {
  shift = null
  connect(new Game())
  startCar(game)
  shiftRewards(game, career)
  renderer.reset()
  driveTime = expiry = 0
  setPause(false)
  hud()
}
function jobBrand() {
  const crew = game.contract?.overtime
    ? arcade
    : game.contract?.trailer
      ? carrier
      : game.contract?.trace
        ? studio
        : game.contract?.job.episode != null
          ? radioStation
          : game.contract &&
            crews[game.contract.job.client ?? Math.floor(game.contract.i / 3)]
  el('objective').style.setProperty('--ink', crew?.color || 'var(--a)')
  el('jobLogo').innerHTML = crew
    ? `<path fill="${crew.color}" d="${crew.mark}"/>`
    : ''
}
function connect(next) {
  game = next
  jobBrand()
  applyControl(game, career.turf)
  game.radio = career.radio
  game.album = career.album
  game.jumps = career.jumps
  game.parts = career.garage
  game.salvage = career.salvage
  game.lockup = career.lockup
  game.phones = career.phones
  game.trust = career.trust
  game.grudges = career.grudges
  game.sales = career.sales
  game.money = career.cash
  game.onEvent = (event, text) => {
    if (event === 'trafficHorn') return sound.event(event, text)
    if (
      [
        'power',
        'powerDown',
        'incident',
        'flare',
        'service',
        'checkpoint',
        'pickup',
        'door',
        'rail',
        'heat',
        'busted',
        'clear',
        'hurt',
      ].includes(event)
    )
      changed = true
    if (event === 'score') {
      changed = true
      return
    }
    if (event !== 'hurt')
      sound.event(event, event === 'hit' ? game.shake : null)
    if (event === 'hit') pads.rumble(game.shake / 7, 0.4, 170)
    else if (event === 'heat') pads.rumble(0.25, 0.6, 240)
    else if (event === 'busted' || event === 'flare') pads.rumble(1, 1, 460)
    if (event === 'door') driveTime = expiry = 0
    if (text) {
      notice = text
      expiry = game.clock + 2.2
    }
  }
}
function setPause(value, mode = 'pause') {
  paused = value
  keys.clear()
  document
    .querySelectorAll('.pressed')
    .forEach((b) => b.classList.remove('pressed'))
  el('menu').hidden = !value || mode === 'tuner'
  sound.update(game.p, paused)
  if (!value || mode === 'tuner') return
  sound.receiver?.update(null)
  autosave()
  if (game.contract && mode !== 'map') return
  el('menuTitle').textContent =
    mode === 'map' ? 'City map' : mode === 'end' ? 'Shift complete' : 'Paused'
  el('subtitle').textContent = game.contract
    ? game.contract.job.brief
    : game.rescue?.kind === 'patrol'
      ? patrolHint(game)
      : game.rescue?.kind === 'fire'
        ? 'Stop in the orange ring and hold Space or Spray for two seconds. Open Dispatch to cancel.'
        : game.rescue
          ? 'Rescue call · ' +
            game.phase +
            '. Stop in the blue ring. Open Dispatch to cancel the call.'
          : game.boostRun
            ? 'Lose the rival drivers and stop in the ring for one second. Open Dispatch to cancel the run.'
            : game.heat
              ? 'Use H to find a blue amnesty star. Collect it to lose one wanted star. You can also switch to a different civilian car while police are searching and stay unseen for two seconds.'
              : game.taxi
                ? 'Taxi duty · ' +
                  game.phase +
                  '. Stop in the yellow circle. Press T to end duty.'
                : game.returnPoint
                  ? 'Your delivery timer is paused. Walk to a blue subway entrance, a mint door or an amber pier and press F to enter or board.'
                  : game.done
                    ? 'You earned $' +
                      game.money.toLocaleString('en-US') +
                      '. Keep exploring Manhattan or start a new shift.'
                    : 'Follow the mint route or explore the city. On foot, press F at blue subway entrances, mint doors and amber piers.'
  if (
    !game.heat &&
    game.p.onFoot &&
    !game.room &&
    !game.rescue &&
    !game.contract &&
    !game.boostRun &&
    !game.encounters.active &&
    watchedTheft(game, game.targetCar)
  )
    el('subtitle').textContent =
      'A star on the car button warns that taking this car will alert police. Look for patrolling cruisers marked by blue shields on the radar.'
  el('resume').textContent = game.done ? 'Free drive' : 'Resume'
  el('park').textContent = game.returnPoint
    ? 'Return to route  ·  C'
    : 'Explore Central Park  ·  C'
  el('phoneMenu').hidden = !!game.contract
  el('reelMenu').hidden = !!game.contract
  el('ferryMenu').hidden = !!(
    game.shuttle ||
    game.contract ||
    game.rescue ||
    game.boostRun ||
    game.taxi
  )
  if (game.ferry)
    el('subtitle').textContent = game.ferry.ride
      ? 'Press F to request a stop. Open Ferry options to take the helm.'
      : 'Steer through the buoy rings and stop for 1.5 seconds at each pier.'
  if (drivingTow(game))
    el('subtitle').textContent =
      'Face the same way as the parked car. Stop just ahead of it. Press Z to hook or release. Leave the car at the gold wrench for service.'
  if (freeTruck(game))
    el('subtitle').textContent = game.hitched
      ? 'Stop with the trailer inside the striped bay. Press Z or tap Deliver. Leaving the cab or traveling by map parks the trailer.'
      : 'Reverse to the gold pin. Stop and press Z or tap Hitch. The amber trailers on the map can be towed with any Mastodon.'
  el('shuttleMenu').hidden =
    !!game.shuttle?.cab ||
    !!game.ferry ||
    !!game.contract ||
    !!game.rescue ||
    !!game.boostRun ||
    !!game.taxi
  el('shuttleMenu').textContent = game.shuttle
    ? 'Bus options · U'
    : 'Night bus · U'
  if (game.shuttle?.cab)
    el('subtitle').textContent = game.shuttle.car
      ? 'Press F to get out early.'
      : 'Stay by the curb to board. Press F to cancel.'
  else if (game.shuttle) {
    el('subtitle').textContent = game.shuttle.car
      ? 'Press F to get off at the next stop. Open Bus options to take the wheel.'
      : 'Stop at all four marked stops to finish your loop.'
  }
  el('dispatchMenu').hidden = !!game.shuttle || !!game.ferry
  el('taxiMenu').hidden =
    !!game.ferry ||
    (!!game.shuttle && !game.shuttle.cab) ||
    !!game.contract ||
    !!game.rescue ||
    !!game.boostRun
  el('taxiMenu').textContent = game.shuttle?.cab
    ? 'Cab ride · T'
    : game.taxi
      ? 'On duty · Taxi options  T'
      : isCab(game.p)
        ? 'Local fares · T'
        : 'Taxi · Drive or ride  T'
  el('restart').hidden = !!game.contract
  el('dispatchMenu').textContent = game.contract
    ? 'Job options · J'
    : 'Dispatch · Jobs & garage   J'
  updateBays(game)
  el('getawayRuns').disabled = !!(
    game.room ||
    game.p.boat ||
    game.p.onFoot ||
    game.p.damage >= 100
  )
  el('park').disabled =
    el('stops').disabled =
    el('destinations').disabled =
      !!game.ferry ||
      !!game.contract ||
      !!game.shuttle ||
      !!game.taxi ||
      !!game.rescue ||
      !!game.boostRun ||
      !!game.room?.to ||
      !!game.heat ||
      game.clock < game.resetUntil
  railPause(game, () => {
    autosave()
    pinInfo()
  })
  pinInfo()
  el('resume').focus({ preventScroll: true })
}
function toggleSound() {
  sound.toggle()
  change('sound', sound.enabled)
  el('waves').setAttribute(
    'd',
    sound.enabled
      ? 'M16 9Q19 12 16 15M19 6Q25 12 19 18'
      : 'M16 10L21 15M21 10L16 15',
  )
  el('audio').setAttribute(
    'aria-label',
    sound.enabled ? 'Mute sound' : 'Turn sound on',
  )
}
const bindings = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'brake',
}
function finishShift() {
  el('menu').hidden = true
  shiftOver(
    game,
    () => {
      start()
      autosave()
    },
    () => manageSaves(game, shift, finishShift, (data) => restore(data, true)),
  )
}
function press(key) {
  if (paused) return
  if (key === 'brake' && !keys.has(key) && game.punch()) changed = true
  keys.add(key)
}
function bind() {
  setupVitals()
  el('switchGrid').onclick = (e) => {
    const button = e.target.closest('button')
    if (!paused && button && !button.disabled) {
      cycleTarget(game, Number(button.dataset.light))
      hud()
    }
  }
  el('overtime').onclick = () => {
    if (!paused && game.contract?.overtime) {
      nextChip(game, true)
      hud()
    }
  }
  el('lightPanel').onclick = () => {
    if (!paused) {
      cycleTarget(game)
      hud()
    }
  }
  el('power').onclick = () => {
    if (!paused && (game.p.onFoot ? useFootPower(game) : activate(game))) hud()
  }
  el('vitals').onclick = () => {
    if (paused) return
    setPause(true)
    el('menu').hidden = true
    openSupplies(game, () => {
      setPause(false)
      hud()
      autosave()
    })
  }
  el('stars').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M12 2L15.1 8.5 22 9.5 17 14.5 18.3 21.5 12 18.1 5.7 21.5 7 14.5 2 9.5 8.9 8.5Z"/></svg>'.repeat(
      maxHeat,
    )
  el('cells').innerHTML = '<i></i>'.repeat(12)
  el('phoneMenu').onclick = () => phoneMenu()
  el('ferryOptions').onclick = () => el('ferryMenu').onclick()
  el('ferryMenu').onclick = () => transit(openFerry)
  el('shuttleMenu').onclick = () =>
    game.shuttle?.cab ? el('taxiMenu').onclick() : transit(openBus)
  function transit(open) {
    if (game.contract) return
    const wasPaused = paused
    setPause(true)
    el('menu').hidden = true
    open(game, (changed) => {
      if (changed) {
        renderer.reset()
        autosave()
        driveTime = 0
      }
      setPause(!changed && wasPaused)
      hud()
    })
  }
  el('taxiMenu').onclick = () => {
    if (game.contract) return
    const wasPaused = paused
    setPause(true)
    el('menu').hidden = true
    openTaxi(game, (changed) => {
      if (changed) {
        renderer.reset()
        autosave()
        driveTime = 0
      }
      setPause(!changed && wasPaused)
      hud()
    })
  }
  el('objective').onclick = () => {
    if (game.room?.local && !paused) return setPause(true, 'map')
    if (game.fight && !paused) return dispatch(true)
    if ((game.rescue || game.boostRun) && !paused) return dispatch()
    if (game.ferry && !paused) return el('ferryMenu').onclick()
    if (game.shuttle && !paused) return el('shuttleMenu').onclick()
    if (game.taxi && !paused) el('taxiMenu').onclick()
  }
  el('condition').onclick = () => {
    if (
      paused ||
      game.contract ||
      game.shuttle ||
      game.taxi ||
      game.rescue ||
      game.boostRun ||
      (game.p.onFoot && !canScout(game) && !insideGarage(game)) ||
      (game.room && !insideGarage(game)) ||
      game.p.boat
    )
      return
    setPause(true)
    el('menu').hidden = true
    openShop(
      game,
      renderer.sprites,
      () => {
        setPause(false)
        hud()
      },
      saveCash,
    )
  }
  for (const [i, id] of ['backHome', 'backAway'].entries()) {
    el(id).onclick = () => {
      if (!paused && backCrew(game, i)) {
        changed = true
        hud()
      }
    }
  }
  el('keepBag').onclick = () => {
    if (!paused && keepBag(game)) hud()
  }
  el('backupCall').onclick = () => {
    if (!paused && game.callBackup()) hud()
  }
  el('turfBadge').onclick = () => dispatch(true)
  el('siren').onclick = () => {
    if (!paused && !el('siren').hidden) {
      game.p.beacon = !game.p.beacon
      changed = true
    }
  }
  el('boostStatus').onclick = dispatch
  el('station').onclick = () => {
    if (!paused) radioMenu()
  }
  el('audio').onclick = toggleSound
  el('busOptions').onclick = () => el('shuttleMenu').onclick()
  el('hitch').onclick = () => {
    if (
      !paused &&
      (game.p.onFoot
        ? usePress(game)
        : drivingTow(game)
          ? useLift(game, constrain)
          : useHitch(game, constrain))
    ) {
      changed = true
      hud()
    }
  }
  el('horn').onclick = () => {
    if (paused) return
    if (reportTheft(game)) {
      changed = true
      hud()
    } else honk(game)
  }
  el('useCar').onclick = () => {
    if (!paused) interact()
  }
  el('dispatchMenu').onclick = el('dispatchButton').onclick = dispatch
  duo = localPlay(renderer, sound, toggleSound, () => {
    el('hud').hidden = false
    setPause(false)
    renderer.draw(game, 0)
    hud()
  })
  el('reelMenu').onclick = reelMenu
  el('duoMenu').onclick = () => {
    if (!paused) setPause(true)
    el('menu').hidden = true
    el('hud').hidden = true
    duo.open()
  }
  el('pause').onclick = () => (game.contract ? dispatch() : setPause(true))
  el('radar').onclick = () => setPause(true, 'map')
  el('resume').onclick = () => setPause(false)
  el('openSaves').onclick = openSaves
  el('settingsMenu').onclick = settingsMenu
  el('big').onclick = (e) => {
    if (!pinnable()) return
    const r = el('big').getBoundingClientRect()
    const point = mapPoint(
      (e.clientX - r.left) / r.width,
      (e.clientY - r.top) / r.height,
    )
    // Choosing the existing pin again removes it. A finger covers more.
    const near =
      game.waypoint &&
      dist(game.waypoint, point) < (touchControls.matches ? 1500 : 800)
    if (game.setWaypoint(near ? null : point)) {
      changed = true
      pinInfo()
    } else pinInfo('No street there. Pick a spot on land.')
  }
  el('clearPin').onclick = () => {
    game.setWaypoint(null)
    changed = true
    pinInfo()
    el('resume').focus({ preventScroll: true })
  }
  el('restart').onclick = () => {
    start()
    autosave()
  }
  const destinations = []
  function group(title, options) {
    const group = document.createElement('optgroup')
    group.label = title
    for (const place of options) {
      const option = new Option(
        place.service ? place.name + ' · Service' : place.name,
        String(destinations.length),
      )
      destinations.push(place)
      group.append(option)
    }
    el('destinations').append(group)
    return group
  }
  group('Neighborhoods & bridge', sights)
  group('Street views · On foot', streetViews)
  group(
    'Getaway runs · Lose the police',
    getaways.map((spot, i) => ({
      name: spot.stars + '★ · ' + spot.name + ' · $' + spot.pay,
      run: i,
    })),
  ).id = 'getawayRuns'
  group(
    'Street calls · Bag chases',
    scenes.map((s, i) => ({ name: s.name + ' · $' + s.pay, scene: i })),
  )
  group(
    'Street calls · Car thefts',
    carCalls.map((q, id) => ({ name: q.name + ' · $' + q.pay, theft: id })),
  )
  group(
    'Street calls · Your car',
    carCalls.map((q, ride) => ({ name: q.name + ' · Protect your car', ride })),
  )
  group(
    'Street calls · Passenger rescues',
    extractions.map((q, id) => ({ name: q.name + ' · $' + q.pay, aid: id })),
  )
  group(
    'Emergency fleet · Free drive',
    fleet.map((s, unit) => ({ name: s.name, unit })),
  )
  group(
    'Crew clashes · On foot',
    districts.map((d, i) => ({ name: d.name + ' · Clash', clash: i })),
  )
  group('Motor Works · service bays', bays)
  group('Freight stops · on foot', yards)
  group('Boat piers · on foot', docks)
  group('Subway entrances · on foot', stations)
  group('Interiors · on foot', interiors)
  group(
    'Street calls · Pickpockets',
    scenes.map((s, pocket) => ({ name: s.name + ' · Wallet', pocket })),
  )
  group(
    'Salvage yards · Car presses',
    scrapPlots.map((q) => ({ name: q.name + ' · Press', press: q.id })),
  )
  group(
    'Impound · Collect a car',
    precincts.map((q) => ({ name: q.name + ' · Impound', impound: q.id })),
  ).id = 'impoundBays'
  el('destinations').onchange = () => {
    const choice = destinations[Number(el('destinations').value)]
    if (choice.impound != null) visitBay(game, choice.impound)
    else if (choice.press != null) visitPress(game, choice.press)
    else if (choice.clash != null) visitClash(game, choice.clash, constrain)
    else if (choice.unit != null) borrowUnit(game, choice.unit)
    else if (choice.aid != null) visitExtraction(game, choice.aid)
    else if (choice.ride != null) visitRide(game, choice.ride)
    else if (choice.theft != null) visitTheft(game, choice.theft)
    else if (choice.pocket != null) visitPocket(game, choice.pocket)
    else if (choice.scene != null) visitScene(game, choice.scene)
    else if (choice.run != null) startGetaway(game, choice.run)
    else game.visitCity(choice)
    el('destinations').selectedIndex = 0
    renderer.reset()
    setPause(false)
  }
  for (const [i, s] of stations.entries())
    el('expressTrains').append(new Option(s.line + '  ·  ' + s.name, String(i)))
  el('cabLine').onclick = () => el('objective').click()
  el('takeCab').onclick = () => {
    if (!paused && takeControls(game)) {
      keys.clear()
      hud()
    }
  }
  el('platform').onclick = () => {
    if (!paused) requestPlatform(game)
  }
  el('train').onchange = () => {
    const value = el('train').value
    if (value.startsWith('local/') || value.startsWith('cab/')) {
      const [, line, dir] = value.split('/')
      boardLocal(game, Number(line), Number(dir), value.startsWith('cab/'))
      keys.clear()
      hud()
    } else board(game, Number(value))
    el('train').selectedIndex = 0
    el('train').blur()
  }
  for (const [i, p] of parkStops.entries())
    el('stops').add(new Option(p.name, String(i)))
  el('stops').onchange = () => {
    game.visitPark(Number(el('stops').value))
    el('stops').selectedIndex = 0
    renderer.reset()
    setPause(false)
  }
  el('park').onclick = () => {
    game.visitPark()
    renderer.reset()
    setPause(false)
  }
  window.addEventListener('keydown', (e) => {
    if (duo.active) return duo.key(e, true)
    if (
      el('settings').open ||
      el('tuner').open ||
      el('supplies').open ||
      el('offers').open ||
      el('phones').open ||
      el('reels').open ||
      el('shuttle').open ||
      el('taxi').open ||
      el('shiftBook').open ||
      el('shop').open
    )
      return
    if (!el('dispatch').hidden) {
      if (
        e.code === 'KeyK' &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      )
        el('dispatch').querySelector('[data-act=files]')?.click()
      if (
        !e.repeat &&
        (e.code === 'Escape' || e.code === 'KeyJ' || e.code === 'KeyG')
      )
        closeBoard()
      return
    }
    if (
      e.code === 'KeyJ' &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    ) {
      e.preventDefault()
      dispatch()
      return
    }
    if (
      e.code === 'KeyK' &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    ) {
      e.preventDefault()
      openSaves()
      return
    }
    if (game.contract && e.code === 'Escape' && !paused && !e.repeat) {
      dispatch()
      return
    }
    if (
      e.target.tagName === 'SELECT' &&
      !['Escape', 'Tab', 'KeyF', 'KeyE'].includes(e.code)
    )
      return
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if ((bindings[e.code] && !paused) || e.code === 'Tab') e.preventDefault()
    if (e.repeat) return
    if (
      e.code === 'KeyB' &&
      !paused &&
      game.encounters.active?.stage === 'return'
    ) {
      el('keepBag').click()
      return
    }
    if (e.code === 'KeyV' && !game.contract) return reelMenu()
    if (e.code === 'KeyO' && !game.contract) return settingsMenu()
    if (e.code === 'Digit2') return el('duoMenu').click()
    if (e.code === 'KeyG' && !paused) {
      dispatch(true)
      return
    }
    if (!paused && (e.code === 'KeyZ' || e.code === 'KeyX') && canBack(game)) {
      el(e.code === 'KeyZ' ? 'backHome' : 'backAway').click()
      return
    }
    if (e.code === 'KeyZ' && !paused && game.contract?.overtime) {
      el('overtime').click()
      return
    }
    if (e.code === 'KeyZ' && !paused && game.room?.local) {
      el('takeCab').click()
      return
    }
    if (e.code === 'KeyX' && !paused) {
      if (game.room?.local) requestPlatform(game)
      else el(game.contract?.lights ? 'lightPanel' : 'power').click()
    }
    if (
      e.code === 'KeyZ' &&
      !paused &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    )
      el('hitch').click()
    if (
      e.code === 'KeyY' &&
      !paused &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey
    )
      el('horn').click()
    if (e.code === 'KeyQ' && !paused) el('backupCall').click()
    if (e.code === 'KeyL' && !paused) el('siren').click()
    if (e.code === 'KeyP' && !game.contract) {
      e.preventDefault()
      phoneMenu()
      return
    }
    if (e.code === 'KeyI' && !game.contract && !game.shuttle) {
      e.preventDefault()
      el('ferryMenu').onclick()
      return
    }
    if (e.code === 'KeyU' && !game.contract && !game.ferry) {
      e.preventDefault()
      el('shuttleMenu').onclick()
      return
    }
    if (
      e.code === 'KeyT' &&
      !game.ferry &&
      (!game.shuttle || game.shuttle.cab) &&
      !game.contract &&
      !game.rescue &&
      !game.boostRun
    ) {
      e.preventDefault()
      el('taxiMenu').onclick()
      return
    }
    if (e.code === 'Escape' || e.code === 'Tab')
      setPause(!paused, e.code === 'Tab' ? 'map' : 'pause')
    if (
      e.code === 'KeyC' &&
      !game.ferry &&
      !game.rescue &&
      !game.shuttle &&
      !game.taxi &&
      !game.contract &&
      !game.room?.to &&
      !game.heat &&
      game.clock >= game.resetUntil
    )
      el('park').onclick()
    if (!paused && (e.code === 'KeyF' || e.code === 'KeyE'))
      interact(e.code === 'KeyE')
    if (!paused && e.code === 'KeyH') {
      e.preventDefault()
      el('vitals').click()
    }
    if (!paused && e.code === 'KeyR') {
      e.preventDefault()
      el('condition').onclick()
    }
    if (!paused && inCar(game)) {
      if (e.code === 'KeyN') return radioMenu()
      if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
        cycle(career.radio, game.p.style, e.code === 'BracketLeft' ? -1 : 1)
        if (!sound.enabled)
          game.onEvent(
            'button',
            fmStations[tuned(career.radio, game.p.style)].name +
              ' · M for sound',
          )
        autosave()
        return
      }
    }
    if (e.code === 'KeyM') toggleSound()
    if (bindings[e.code]) press(bindings[e.code])
  })
  window.addEventListener('keyup', (e) =>
    duo.active ? duo.key(e, false) : keys.delete(bindings[e.code]),
  )
  window.addEventListener('pagehide', () => {
    if (!paused) autosave()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      duo.pause()
      sound.receiver?.update(null)
    }
    if (document.hidden && !paused) autosave()
  })
  window.addEventListener('blur', () => {
    duo.pause()
    if (game.playing && !paused) game.contract ? dispatch() : setPause(true)
    keys.clear()
  })
  for (const button of document.querySelectorAll('[data-key]')) {
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId)
      press(button.dataset.key)
      button.classList.add('pressed')
    }
    button.onlostpointercapture = () => {
      keys.delete(button.dataset.key)
      button.classList.remove('pressed')
    }
    button.oncontextmenu = (e) => e.preventDefault()
  }
}
function write(id, text) {
  if (el(id).textContent !== text) el(id).textContent = text
}
// Profile follows the car's heading. The dot lifts away from the line
// when the wheels lose contact and meets it again on landing.
const profile = el('profile').getContext('2d')
function slopeProfile(p) {
  const g = profile
  g.clearRect(0, 0, 218, 66)
  const dx = Math.sin(p.a),
    dy = -Math.cos(p.a)
  // Keep the profile readable on both the low waterfront and high ridges.
  const at = (s) => {
    const x = p.x + s * dx,
      y = p.y + s * dy
    return p.deck ? deckHeight(station({ x, y })) : elevation(x, y)
  }
  const percent = Math.round((100 * (at(80) - at(-80))) / 160)
  write('incline', (percent > 0 ? '+' : '') + percent + '%')
  const heights = []
  for (let i = 0; i <= 218; i += 2) heights.push(at((i - 50) * 6))
  const low = Math.min(...heights),
    high = Math.max(...heights, p.ground + p.air)
  const scale = Math.min(0.48, 48 / Math.max(1, high - low))
  const screen = (h) => 56 - (h - low) * scale
  g.beginPath()
  heights.forEach((v, i) => g.lineTo(i * 2, screen(v)))
  g.strokeStyle = '#7bf4d4'
  g.lineWidth = 3
  g.stroke()
  g.lineTo(218, 66)
  g.lineTo(0, 66)
  g.closePath()
  g.fillStyle = '#41cdaa4a'
  g.fill()
  g.beginPath()
  g.arc(50, screen(p.ground + p.air), 6, 0, 2 * Math.PI)
  g.fillStyle = '#fff'
  g.fill()
  write(
    'altitude',
    p.air > 4
      ? 'AIR ' + (p.air / 9).toFixed(1) + ' m'
      : Math.round(p.ground / 9) + ' m',
  )
}
function pursuitHUD() {
  const alert = el('chase')
  alert.hidden = !game.heat
  const b = game.blockade
  el('blockWarning').hidden = !b
  if (b)
    write(
      'blockWarning',
      'Roadblock · ' + Math.round(dist(b, game.p) / 9) + ' m',
    )
  el('hud').classList.toggle('getaway', !!game.getaway)
  if (!game.heat) return
  const arrest = game.arrest > 0.04
  const foot = game.police.some((c) => c.officer && !c.officer.returning)
  const air = game.airUnit
  const swap = game.search?.switchUntil
  const deadline = game.search?.until || swap
  const looking = searching(game)
  const status = deadline
    ? swap
      ? 'Car switch'
      : 'Stay unseen'
    : arrest
      ? 'Arrest'
      : air?.locked
        ? 'Spotlight'
        : game.tracked
          ? foot
            ? 'Foot pursuit'
            : 'In pursuit'
          : looking
            ? 'Searching'
            : 'Losing heat'
  const remaining = Math.ceil(game.cooldown * 10) / 10
  const timer = deadline
    ? Math.max(0, deadline - game.clock).toFixed(1) + 's'
    : arrest
      ? (arrestTime - game.arrest).toFixed(1) + 's'
      : remaining.toFixed(1) + 's'
  write('chaseLabel', status)
  write('chaseTime', timer)
  const mode = deadline
    ? 'clear'
    : arrest
      ? 'danger'
      : game.tracked
        ? 'tracked'
        : looking
          ? 'search'
          : 'clear'
  if (alert.dataset.mode !== mode) alert.dataset.mode = mode
  const fill = deadline
    ? Math.max(0, deadline - game.clock) / (swap ? switchTime : sprayTime)
    : arrest
      ? game.arrest / arrestTime
      : Math.min(1, game.cooldown / (game.cooldownMax || 12))
  el('chaseBar').style.transform = 'scaleX(' + fill + ')'
}
const touchControls = matchMedia('(pointer: coarse)')
function hud() {
  if (!paused && choosing(game.contract)) {
    setPause(true)
    el('menu').hidden = true
    openOffers(
      game.contract,
      career,
      (side) => {
        if (side == null) return dispatch()
        chooseDeal(game, side)
        jobBrand()
        autosave()
        setPause(false)
        hud()
      },
      () => {
        setPause(false)
        openSaves()
      },
    )
  }
  const p = game.p
  vitalsHUD(game, write)
  conditionHUD(game)
  const profileVisible = !game.room && !p.boat && (p.deck || p.ground > 0)
  el('elevation').hidden = !profileVisible
  if (profileVisible) slopeProfile(p)
  const foot = p.onFoot
  const phone = foot && localPhone(game)
  const target = game.targetCar,
    loan = offerCar(game)
  const place = game.place,
    room = game.room
  const pier = p.boat ? landing(p) : null
  el('train').hidden = !room?.station || !!room.to
  if (room?.station && !room.to) {
    const group = el('localTrains'),
      available = localAvailable(game)
    const here = stations.indexOf(room.place)
    const key = here + '/' + available
    if (group.dataset.here !== key) {
      group.dataset.here = key
      const drivers = el('cabTrains')
      drivers.hidden = group.hidden = !available
      group.replaceChildren()
      drivers.replaceChildren()
      if (available)
        for (const { line, dir, name, terminal } of departures(room.place)) {
          const n = Math.abs(
            locals[line].stops.indexOf(here) -
              (dir === 1 ? locals[line].stops.length - 1 : 0),
          )
          const route =
            name +
            ' → ' +
            terminal.name +
            ' · ' +
            n +
            (n === 1 ? ' stop' : ' stops')
          group.append(new Option(route, 'local/' + line + '/' + dir))
          drivers.append(
            new Option('Drive · ' + route, 'cab/' + line + '/' + dir),
          )
        }
      el('train').options[0].textContent = available
        ? 'Choose train · Ride or drive'
        : 'Choose subway destination'
      el('train').selectedIndex = 0
      for (const [i, s] of stations.entries())
        el('expressTrains').children[i].disabled = s === room.place
    }
  }
  el('hud').classList.toggle('inside', !!room)
  el('hud').classList.toggle('in-garage', insideGarage(game))
  const entrance = foot && !room && !target && !place && !loan && door(game)
  el('hud').classList.toggle('boating', !!p.boat)
  el('hud').classList.toggle('walking', foot)
  el('footMode').hidden = !foot
  const truck = freeTruck(game)
  const hauling = !!game.contract?.trailer
  const recovery = drivingTow(game)
  const towing = hauling || !!game.hitched || !!game.towed
  el('gauge').hidden = foot
  el('nitro').hidden = foot || towing
  const punching = canPunch(game)
  el('brakeHint').hidden = foot && !punching
  const noExit = hauling || !!game.contract?.trace || !!game.contract?.overtime
  el('exitHint').hidden = foot || noExit
  el('useCar').hidden = noExit
  const hint = el('brakeHint').lastChild
  const action = punching
    ? ' Punch'
    : p.boat
      ? ' Brake'
      : p.style === 14
        ? ' Brake / spray'
        : ' Handbrake'
  if (hint.nodeValue !== action) hint.nodeValue = action
  write('moveHint', foot ? 'Walk' : p.boat ? 'Steer' : 'Drive')
  write('boostHint', towing ? 'Low gear' : foot ? 'Sprint' : 'Nitro')
  write(
    'footMode',
    room?.station
      ? 'Subway'
      : p.sprint && p.speed > 1
        ? 'Sprinting'
        : target && !loan && !room
          ? specs(target).name
          : 'On foot',
  )
  const nearCar = foot && target && !room && !phone && !loan && !place
  const risk = !!(nearCar && watchedTheft(game, target))
  el('useCar').classList.toggle('watched', risk)
  write(
    'carAction',
    risk
      ? target.style === 8
        ? 'Take cruiser ★'
        : canBoost(game, target)
          ? 'Boost car ★'
          : 'Steal car ★'
      : nearCar && canSwitch(game, target)
        ? 'Switch · −1★'
        : phone
          ? 'Answer phone'
          : room
            ? room.to
              ? 'In transit'
              : 'Exit to street'
            : p.boat
              ? pier.best <= 205
                ? 'Dock'
                : 'Find a pier'
              : loan
                ? 'Borrow crew car'
                : place
                  ? place.kind === 'pier'
                    ? 'Board boat'
                    : place.kind === 'station'
                      ? 'Enter subway'
                      : 'Enter ' + place.name
                  : !foot
                    ? game.exiting
                      ? 'Cancel stop'
                      : 'Exit car'
                    : !target
                      ? entrance
                        ? 'Enter garage'
                        : 'Find a car'
                      : canBoost(game, target)
                        ? 'Boost car'
                        : target.cabId != null || target.style === wrecker
                          ? 'Enter truck'
                          : target.parked
                            ? target.marked
                              ? 'Take marked car'
                              : 'Enter car'
                            : target.style === 14
                              ? 'Take fire engine'
                              : target.style === 10
                                ? 'Take ambulance'
                                : target.style === 8
                                  ? 'Take cruiser'
                                  : target.style === atlas
                                    ? 'Take van'
                                    : 'Steal car',
  )
  el('useCar').disabled =
    !!room?.to ||
    (!phone && !room && foot && !target && !place && !loan && !entrance) ||
    (p.boat && pier.best > 205)
  const boost = document.querySelector('[data-key="boost"]')
  const boostText = towing
    ? 'Low'
    : p.boat
      ? 'Boost'
      : game.fight
        ? 'Dodge'
        : foot
          ? 'Run'
          : 'N₂O'
  if (boost.textContent !== boostText) boost.textContent = boostText
  const mph = String(Math.round(p.speed / 4))
  if (el('digits').dataset.speed !== mph) {
    el('digits').innerHTML = '<i>' + '0'.repeat(3 - mph.length) + '</i>' + mph
    el('digits').dataset.speed = mph
  }
  Array.from(el('cells').children).forEach((cell, i) =>
    cell.classList.toggle('empty', i >= Math.round(p.boost * 0.12)),
  )
  Array.from(el('stars').children).forEach((s, i) =>
    s.classList.toggle('hot', i < game.heat),
  )
  scoreHUD(game, write)
  write('cash', game.money.toLocaleString('en-US'))
  const job = game.contract,
    fare = game.taxi
  el('hud').classList.toggle('on-duty', !!fare || !!game.shuttle?.cab)
  el('cabHint').hidden =
    truck ||
    !!game.shuttle ||
    !!job ||
    !!game.heat ||
    !!game.rescue ||
    !!game.boostRun
  el('hud').classList.toggle('in-job', !!job)
  el('objective').classList.toggle(
    'urgent',
    game.rescue ? game.rescue.seconds < 10 : !!job && timeLeft(job) < 10,
  )
  const progress = game.stop
    ? 'Run ' + pad(game.job + 1) + '  ·  Bonus $' + game.bonus
    : 'Courier run ' + pad(game.job + 1) + ' / ' + pad(game.jobCount)
  write(
    'run',
    fare
      ? fare.riding
        ? '$' +
          fare.base +
          ' + $' +
          tip(fare) +
          ' tip • ' +
          Math.max(0, Math.ceil(fare.limit - fare.time)) +
          's'
        : 'Taxi • $' + fare.base + ' + tip'
      : job
        ? (job.trailer
            ? 'Freight'
            : job.lights
              ? job.job.name
              : job.job.episode != null
                ? 'Night Radio'
                : crews[job.job.client ?? Math.floor(job.i / 3)].name) +
          ' • ' +
          Math.max(0, Math.ceil(timeLeft(job))) +
          's • ' +
          (job.job.hits
            ? job.hits + '/' + job.job.hits + ' impacts'
            : job.step + 1 + '/' + job.job.steps.length)
        : room
          ? room.station
            ? 'NYC Subway'
            : 'Interior'
          : p.boat
            ? 'Harbor'
            : game.returnPoint || !core(p)
              ? 'Free drive'
              : game.done
                ? 'Shift complete'
                : progress,
  )
  let instruction
  if (job) {
    const step = task(game)
    instruction = job.trailer
      ? freightPrompt(game)
      : job.hold
        ? 'Hold still • ' + (step.hold - job.hold).toFixed(1) + 's'
        : step.label
    if (room?.to) instruction = 'To ' + room.to.name
    else if (room && step.spot && room.place === step.inside)
      instruction = 'Walk into the gold ring'
    else if (room && !step.train) instruction = 'F • Exit ' + room.place.name
    else if (game.rival && job.job.race) {
      const lead = Math.round((station(p) - station(game.rival)) / 9)
      instruction =
        lead === 0
          ? 'Beat the pace car'
          : Math.abs(lead) + ' m ' + (lead > 0 ? 'ahead' : 'behind')
    } else if (job.step && job.job.car?.style === 8 && game.heat)
      instruction = job.clear
        ? 'Stay clear • ' + Math.ceil(5 - job.clear) + 's'
        : 'South • Lose patrols'
  }
  write(
    'task',
    phone
      ? 'F • ' + phone.name
      : fare
        ? game.phase
        : job
          ? instruction
          : room
            ? room.to
              ? 'To ' + room.to.name
              : room.place.name
            : p.boat
              ? pier.port.name + ' · ' + Math.round(pier.best / 9) + ' m'
              : game.goal && game.stop > 0 && game.stop < game.total - 1
                ? 'Checkpoint ' + game.stop + ' / ' + (game.total - 2)
                : game.phase,
  )
  if (game.getaway) {
    const spot = getaways[game.getaway.id]
    write(
      'run',
      'Getaway • $' +
        spot.pay +
        ' • ' +
        Math.floor(game.clock - game.getaway.start) +
        's',
    )
    write('task', game.phase)
  }
  boostHUD(game, write)
  rescueHUD(game, write)
  turfHUD(game, write)
  lightsHUD(game, write)
  trialHUD(job, write)
  arcadeHUD(job, write)
  const symbol = el('supplyIcon')
  const type = game.goal?.supply
  if (symbol.dataset.type !== (type || '')) {
    symbol.dataset.type = type || ''
    symbol.innerHTML = type
      ? `<path fill="${supplies[type].color}" fill-rule="evenodd" stroke="none" d="${supplies[type].path}"/>`
      : ''
  }
  if (type) {
    const site = game.goal
    write('run', supplies[site.supply].name + ' · ' + site.name)
    write(
      'task',
      type === 'amnesty'
        ? 'Cross the star · Lose 1★'
        : powers[type]
          ? p.onFoot
            ? 'Find a car'
            : 'Drive over the marker'
          : !p.onFoot && dist(p, site) < 95
            ? 'Get out · F'
            : 'Walk to the marker',
    )
  }
  if (game.waypoint && game.goal === game.waypoint) {
    write('run', 'Waypoint')
    write('task', game.waypoint.name)
  }
  if (game.findBay) {
    write('run', game.heat ? 'Motor Works · Respray' : 'Motor Works')
    write(
      'task',
      atBay(p)
        ? p.speed <= 12
          ? game.heat
            ? 'Respray · R'
            : 'Open service · R'
          : 'Stop at the wrench'
        : game.bayRoute.at(-1).name,
    )
  }
  garageHUD(game, write)
  streetHUD(game, write)
  boutHUD(game, write)
  busHUD(game, write)
  ferryHUD(game, write)
  driversHUD(game, write)
  ticker(game, sound, write)
  jumpHUD(game, write)
  const touchHitch = touchControls.matches
  el('hitch').hidden = !truck && !recovery
  if (recovery) {
    const load = game.towed
    const near = !load && localCar(game)
    const ready = !!(load ? atBay(load) : aligned(p, near))
    const paid = (load || near || customer(game))?.breakdown != null
    const action = load ? (ready && paid ? 'Deliver' : 'Release') : 'Hook'
    write('hitchAction', action)
    el('hitch').classList.toggle('ready', ready)
    if (
      !game.findBay &&
      !game.vitals.track &&
      !game.encounters.active &&
      !game.getaway
    ) {
      write(
        'run',
        paid ? 'Roadside · $' + nextCall(game).pay : 'Osprey · Free drive',
      )
      write(
        'task',
        ready
          ? p.speed > 7
            ? 'Brake to stop'
            : load && game.heat
              ? 'Lose the police'
              : touchHitch
                ? 'Tap ' + action
                : action + ' • Z'
          : load
            ? !game.goal || dist(load, game.goal) < 140
              ? 'Car into gold bay'
              : game.goal.name
            : near
              ? 'Back up to car'
              : paid
                ? 'Find the stranded car'
                : 'J · Roadside tow',
      )
    }
  }
  if (truck) {
    const t = game.hitched
    const near = !t && nearestCargo(game, 160)
    const ready = !!(t ? parkedInBay(t) : readyToHitch(p, near))
    write('hitchAction', t ? (ready ? 'Deliver' : 'Unhitch') : 'Hitch')
    el('hitch').classList.toggle('ready', ready)
    if (
      !game.findBay &&
      !game.vitals.track &&
      !game.encounters.active &&
      !game.getaway &&
      (near || t)
    ) {
      write(
        'run',
        t ? 'Freight · $' + yards[t.origin].pay : 'Mastodon · Free drive',
      )
      write(
        'task',
        ready
          ? p.speed > 7
            ? 'Brake to stop'
            : t
              ? touchHitch
                ? 'Tap Deliver'
                : 'Deliver • Z'
              : touchHitch
                ? 'Tap Hitch'
                : 'Hitch trailer • Z'
          : t
            ? dist(t, destination(t).bay) < 180
              ? 'Align trailer in bay'
              : destination(t).name
            : 'Reverse to gold pin',
      )
    }
  }
  el('distance').hidden =
    !!game.ferry?.ride || !!game.shuttle?.hold || (!game.goal && !game.findBay)
  el('parkHint').textContent = game.returnPoint
    ? 'Return to route'
    : 'Central Park'
  if (game.findBay || game.goal) {
    const path = game.findBay ? game.bayRoute : route(p, game.goal)
    const meters = Math.round(
      path.slice(1).reduce((sum, b, i) => sum + dist(path[i], b), 0) / 9,
    )
    write(
      'distance',
      game.towed &&
        game.goal?.service &&
        !game.findBay &&
        dist(game.towed, game.goal) < 165
        ? Math.round(dist(game.towed, game.goal) / 9) + ' m'
        : hauling && !job.step
          ? Math.round(
              (Math.hypot(p.x - job.trailer.x, p.y - job.trailer.y) - 56) / 9,
            ) + ' m'
          : game.hitched &&
              game.goal?.yardBay &&
              !game.findBay &&
              dist(game.hitched, game.goal) < 190
            ? Math.round(dist(game.hitched, game.goal) / 9) + ' m'
            : meters + ' m',
    )
  }
  const { i, j, dx, dy } = local(p)
  const park = inPark(p),
    uptown = p.y < parkBottom
  const circle = Math.hypot(p.x - 1200, p.y - parkBottom) < 235
  write(
    'district',
    park
      ? 'Central Park'
      : circle
        ? 'Columbus Circle'
        : uptown
          ? i < 2
            ? 'Upper West Side'
            : 'Upper East Side'
          : j < 0 && !onBroadway(p)
            ? 'Midtown'
            : onBroadway(p)
              ? 'Broadway'
              : i <= 1
                ? "Hell's Kitchen"
                : i >= 3
                  ? 'Midtown East'
                  : j >= 2 && j <= 9
                    ? 'Times Square'
                    : 'Midtown',
  )
  write(
    'street',
    p.under
      ? 'Transverse Road'
      : p.bridge
        ? 'Park Drive Bridge'
        : park
          ? parkLocation(p)
          : uptown
            ? (i === 1
                ? 'Central Park West'
                : i === 0
                  ? 'Columbus Ave'
                  : 'Fifth Ave') +
              '  /  ' +
              (i === 4 ? street(j).replace('W ', 'E ') : street(j))
            : j === -8
              ? 'Central Park South'
              : onBroadway(p)
                ? street(j)
                : Math.abs(dx) < Math.abs(dy)
                  ? streets[i] + '  /  ' + street(j)
                  : street(j) + '  /  ' + streets[i],
  )
  if (!core(p)) {
    if (p.boat)
      write(
        'district',
        p.y > 40400
          ? 'New York Harbor'
          : p.x < (p.y < 18000 ? 0 : 4300)
            ? 'Hudson River'
            : 'East River',
      )
    else write('district', district(p))
    const streetName = game.ferry
      ? ferries[game.ferry.line].code + ' · River ferry'
      : p.boat
        ? 'Motorboat'
        : nearest(p)?.name || 'Waterfront'
    write(
      'street',
      underSpan(p)
        ? streetName + ' · Under Brooklyn Bridge'
        : p.deck
          ? p.ground < 150
            ? 'Approach ramp'
            : 'East River crossing'
          : streetName,
    )
  }
  const square = squareAt(p.x, p.y)
  if (square) write('street', square.name)
  if (room) {
    write('district', room.place.name)
    write('street', room.station ? 'Subway platform' : 'Interior')
  }
  write(
    'message',
    game.encounters.active?.aid
      ? ''
      : room
        ? game.clock < expiry
          ? notice
          : ''
        : game.arrest > 0.2
          ? p.onFoot
            ? 'Run or take a car!'
            : 'Drive away!'
          : p.blaze
            ? 'Engine fire · Exit now · ' +
              Math.ceil(remainingFire(game, p)) +
              's'
            : game.clock < expiry
              ? notice
              : '',
  )
  pursuitHUD()
  precinctHUD(game, write)
  pressHUD(game, write, touchHitch)
  el('message').classList.toggle(
    'pursuit',
    game.heat > 0 &&
      (game.arrest > 0.2 || game.clock - game.lastPedestrianHit < 2.2),
  )
  document.querySelector('footer').style.opacity =
    driveTime > 5 && !foot ? '0' : '1'
  railHUD(game, write)
  if (!room?.local) map(mini, game, 180)
}
let last = 0,
  acc = 0
// Controllers act as a second keyboard. In menus they move the focus.
function pollPads() {
  const list = pads.list()
  if (!list.length && !pads.active) return
  const root = openMenu()
  const splitScreen = duo.active && root?.id === 'duo' && duo.playing
  for (const [n, pad] of list.entries()) {
    const edges = pads.pressed(pad)
    if (splitScreen) continue
    for (const i of edges) {
      if (root && i !== 9 && i !== 1) navigate(root, i)
      else if (root && root.id !== 'menu') closeTop(root)
      else if (!root || i === 9 || i === 1) {
        const code = root ? 'Escape' : shortcuts[i]
        if (code)
          window.dispatchEvent(
            new KeyboardEvent('keydown', { code, cancelable: true }),
          )
      }
    }
    if (n === 0 && edges.length) showPadLabels()
  }
  if (splitScreen) {
    // One controller joins the keyboard as player two.
    const offset = list.length > 1 ? 0 : 1
    for (const i of [0, 1]) {
      const pad = list[i - offset]
      if (pad || pads.sent.has('duo' + i)) duo.pad(i, pad, pads)
    }
    return
  }
  const p = game.p
  pads.drive(
    'solo',
    paused || root ? null : list[0],
    keys,
    !p.onFoot && !p.boat && !game.room,
    press,
  )
}
function closeTop(root) {
  const close = root.querySelector(
    '[data-close], [data-slot-action=close], [aria-label^=Close]',
  )
  if (close?.offsetParent) return close.click()
  if (root.tagName !== 'DIALOG')
    return window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }),
    )
  root.dispatchEvent(new Event('cancel', { cancelable: true }))
}
let padLabels = false
function showPadLabels() {
  if (padLabels) return
  padLabels = true
  for (const k of document.querySelectorAll('#hud kbd')) {
    const text = labels[k.textContent.trim()]
    if (text) k.textContent = text
  }
}
function frame(t) {
  const dt = Math.max(0, Math.min(0.08, (t - last) / 1000))
  if (!paused || (duo.active && duo.playing))
    renderer.quality.sample((t - last) / 1000, settings.quality)
  last = t
  pollPads()
  if (!paused || duo.active) weather.update(dt)
  sound.indoors = !!game.room
  if (duo.active) duo.frame(dt)
  else if (!paused) {
    acc += dt
    while (acc >= 1 / 90) {
      game.step(1 / 90, keys)
      acc -= 1 / 90
    }
    if (game.playing) driveTime += dt
    if (!game.contract && game.money !== career.cash) saveCash(game.money)
    else if (changed || (game.playing && game.clock >= saveDue)) autosave()
    renderer.draw(game, dt)
    hud()
    const line = localPhone(game, 320)
    const response = game.encounters.active?.response
    sound.update(
      game.p,
      false,
      response && response.phase !== 'held'
        ? game.police.concat(response.unit)
        : game.police,
      game.airUnit,
      game.clock,
      game.responders,
      game.streams,
      line && unlockedPhone(career, line.phone) ? line.start : null,
      !!game.ferry,
      game.room?.local ? trainMotion(game.room).speed : null,
    )
    sound.receiver?.update(
      sound.enabled && !document.hidden ? reception(game) : null,
      career.radio,
    )
    if (game.contract?.result) dispatch()
    if (!game.vitals.lives) {
      setPause(true)
      finishShift()
    } else if (game.finished) {
      game.finished = false
      setPause(true, 'end')
    }
  }
  requestAnimationFrame(frame)
}
// Close enough for the park to show in the first frame.
const nearPark = (p) => p?.y < parkBottom + 2 * H
loadCity()
  .then(async (city) => {
    renderer = new Renderer(el('city'), city)
    const saved = saves.read()
    if (nearPark(saved?.game?.p)) await city.parkland
    bind()
    if (saved && !saved.invalid) restore(saved)
    else {
      start()
      if (saved?.invalid && saves.available) {
        notice = 'Shift could not be opened · K for saved shifts'
        expiry = 5
      }
    }
    el('loading').remove()
    // Browsers only allow audio after a gesture. Restore it on the first one.
    if (settings.sound) {
      const wake = (e) => {
        window.removeEventListener('keydown', wake)
        window.removeEventListener('pointerdown', wake)
        if (
          !sound.enabled &&
          e.code !== 'KeyM' &&
          !e.target.closest?.('#audio')
        )
          toggleSound()
      }
      window.addEventListener('keydown', wake)
      window.addEventListener('pointerdown', wake)
    }
    requestAnimationFrame(frame)
  })
  .catch((err) => {
    console.error(err)
    el('loading').textContent =
      'Could not load the city textures. Check your game files and reload.'
  })
