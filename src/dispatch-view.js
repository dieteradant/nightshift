import { inCar } from './tuner-view.js'
import { policeCar } from './traffic-patrol.js'
import { nextCall, customer } from './tow.js'
import { arcadeBoard, arcadeSummary } from './overtime-view.js'
import { carrier, loads, freightPay } from './freight.js'
import { trialSummary } from './reel-view.js'
import { lightsBoard, lightsSummary, chapterLink } from './lights-view.js'
import { phones, firstFinale, unlockedPhone } from './phones.js'
import { garageLink } from './lockup-view.js'
import { album, scoreLine, episodeSummary } from './radio-view.js'
import { boutMenu, boutSummary, mood, rivalryNotice } from './bout-view.js'
import { turfBoard, raceSummary } from './turf-view.js'
import { localDistrict } from './turf.js'
import { crews, contracts, upgrades, locked, buy, settle } from './dispatch.js'
import './dispatch.css'
import { rescueOffers, rescueSummary } from './medic-view.js'
import { boostOffers, boostSummary, paintOffers } from './boost-view.js'

import { career as file, saves } from './saves.js'
const cash = (n) => '$' + n.toLocaleString('en-US')
const time = (n) => (n / 100).toFixed(2) + ' s'
const logo = (c) =>
  `<svg class="crew-mark" viewBox="0 0 32 26" aria-hidden="true"><path fill="${c.color}" d="${c.mark}"/></svg>`
const button = (id, label, cls = '') =>
  `<button data-act="${id}" class="${cls}">${label}</button>`
const closeIcon =
  '<svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg>'
const board = document.getElementById('dispatch')
let radio = false,
  track = 0
let commit,
  world,
  fleet,
  turf = false,
  circuit = false,
  city = false,
  zone = 0,
  overtime = false,
  freight = false,
  rescue = false,
  unit = 'ambulance',
  boosts = false
let current = 0,
  crew = 0,
  workshop = false,
  active = null,
  busy = false,
  action
const bars = (n) =>
  `<span class="reps">${[0, 1, 2, 3, 4, 5].map((k) => `<i class="${k < n ? 'earned' : ''}"></i>`).join('')}</span>`
const ticket = (job, i) => {
  const done = file.best[i],
    closed = locked(file, i)
  return button(
    'job' + i,
    `<span class="serial">${done ? '✓' : '0' + ((i % 3) + 1)}</span>
 <span><b>${job.name}</b><small>${job.area}</small></span>
 <strong>${closed ? 'Trust ' + (i % 3) * 2 : cash(done ? Math.ceil(job.pay / 2) : job.pay)}</strong>`,
    'ticket ' + (closed ? 'locked ' : '') + (i === current ? 'chosen' : ''),
  )
}
function listings() {
  const c = crews[crew],
    job = contracts[current],
    closed = locked(file, current)
  return `<div class="dispatch-body"><div class="contacts"><small>Crews &nbsp; / &nbsp; Trust</small>
 ${crews
   .map((g, i) =>
     button(
       'crew' + i,
       `<span style="--ink:${g.color}">${logo(g)}
 <span><b>${g.name}</b><small>${g.territory}</small>${bars(file.trust[i])}</span>
 <strong>${mood(file, i)}</strong></span>`,
       'crew ' + (i === crew ? 'chosen' : ''),
     ),
   )
   .join('')}
 <p>A first win earns 2 trust. Replays earn 1 trust and half pay. Press Q on foot in friendly territory at 2 trust to recruit a partner, or while driving at 4 trust for chase backup. Hostile crews can pursue you on foot and by car.</p></div>
 <div class="offers"><small>${c.name} &nbsp; / &nbsp; Contracts</small>
 ${contracts.map((j, i) => (Math.floor(i / 3) === crew ? ticket(j, i) : '')).join('')}
 <div class="brief"><small>${job.seconds} sec &nbsp; • &nbsp; Rival &nbsp; ${crews[(crew + 1) % 3].name} ${file.best[current] ? ' &nbsp; • &nbsp; Best ' + time(file.best[current]) : ''}</small>
 <p>${job.brief}</p>${rivalryNotice(file, crew)}</div>
 ${
   closed
     ? `<p class="closed">Requires ${(current % 3) * 2} trust and a win in ${contracts[current - 1].name}.</p>`
     : busy
       ? '<p class="closed">Finish your ride or lose the police before starting.</p>'
       : button('play', 'Start job &nbsp; →', 'go')
 }
 </div></div>`
}
function garage() {
  return `<div class="workshop"><small>Permanent upgrades &nbsp; / &nbsp; All cars</small>
 ${upgrades
   .map(
     (
       u,
       i,
     ) => `<div><span class="serial">0${i + 1}</span><div><b>${u.name}</b><p>${u.info}</p></div>
 ${file.garage.includes(u.id) ? '<strong>Installed ✓</strong>' : `<button data-act="buy${i}" ${file.cash < u.price ? 'disabled' : ''}>Buy &nbsp; ${cash(u.price)}</button>`}</div>`,
   )
   .join('')}
 ${garageLink(world)}
 <p>Earn cash on courier runs or crew jobs. Installed parts stay with you when you change cars.</p></div>`
}
function manifest(blocked) {
  const job = nextCall(world)
  const tow =
    blocked || world.towed || world.hitched
      ? ''
      : button(
          'tow',
          (customer(world) ? 'Resume roadside call' : 'Roadside tow') +
            ' · ' +
            cash(job.pay) +
            ' →',
          'yard-link',
        ) +
        '<p>' +
        job.name +
        ' → ' +
        job.bay.name +
        '. Use Z or tap Hook. Stop with the car at the wrench and deliver.</p>'
  return `<div class="manifest">
 <div class="brief"><small>Mastodon • Timed jobs</small><p>Hold ↓ to hitch, then ↑ to drive. Swing wide on turns. Hold Shift or Low to creep into the striped bay. Stop with the trailer inside.</p></div>
 ${loads
   .map((j) => {
     const best = file.freight[j.freight]
     return `<button data-act="load${j.freight}" class="ticket" ${blocked ? 'disabled' : ''}>${logo(carrier)}<span><b>${j.name}</b><small>${j.area} · ${j.seconds}s ${best ? ' · ' + time(best) : ''}</small></span><strong>${cash(freightPay(file, j))}</strong></button>`
   })
   .join('')}
 <p>${blocked ? 'Finish your current activity or lose the police to start.' : 'Earn $250 extra for avoiding hard impacts and pedestrian collisions.'}</p>
 ${blocked ? '' : button('yard', 'Find a truck · Free drive →', 'yard-link') + '<p>Take a parked truck with F. Back up, stop and use Z or tap Hitch. Deliver at your own pace.</p>'}
 ${tow}</div>`
}
function loadSummary({ job, result: r, time: elapsed }) {
  return `<div class="receipt">${logo(carrier)}<small>Freight / ${job.area}</small>
<h2>${r ? (r.success ? 'Delivered · ' + cash(r.reward) : r.reason) : job.name}</h2>
<p>${r ? (r.success ? time(r.elapsed) + (r.record ? ' · New best' : '') + (r.bonus ? ' · Includes $250 clean bonus' : '') : job.name) : job.brief}</p>
${r ? '' : `<small>${Math.ceil(job.seconds - elapsed)}s left</small>` + button('resume', 'Resume job', 'go') + button('files', 'Saved shifts · K')}
${r?.success ? button('manifest', 'More loads →', 'go') : ''}
${button('load' + job.freight, 'Retry job', r && !r.success ? 'go' : '')}
${button('leave', r ? 'Return to shift' : 'Abandon job & return')}</div>`
}
function summary() {
  if (active.overtime) return arcadeSummary(active, file)
  if (active.trailer) return loadSummary(active)
  if (active.trace) return trialSummary(active)
  if (active.lights) return lightsSummary(active)
  if (active.job.episode != null) return episodeSummary(active)
  if (active.job.bout != null) return boutSummary(world, file)
  if (active.job.turf != null) return raceSummary(world, file)
  const { result: r, job, step } = active
  const rival = job.rival ?? (crew + 1) % 3
  const ending = job.offers?.[job.deal]
  const next =
    job.phone < firstFinale
      ? job.phone % 2 === 0
        ? job.phone + 1
        : firstFinale + job.team
      : null
  const line = r
    ? r.success
      ? `<h2>Job complete</h2><strong class="payout">+${cash(r.reward)}</strong>
 <p>${time(r.elapsed)}${r.record ? ' • Personal best' : ''}</p>
 <p>${crews[crew].name} +${r.gain} trust${r.loss ? ' &nbsp; / &nbsp; ' + crews[rival].name + ' −1 trust' : ''}</p>${rivalryNotice(file, rival)}
 ${ending ? `<small>${ending.title} · ${file.endings.filter(Boolean).length}/6 endings</small><p>${ending.outro}</p>` : ''}`
      : `<h2>Job failed</h2><p>${r.reason}</p>`
    : `<h2>${job.name}</h2><p>${job.brief}</p><small>${job.steps[step].label} • ${Math.ceil(job.seconds - active.time)}s left</small>`
  return `<div class="receipt">${logo(crews[crew])}<small>${crews[crew].name} &nbsp; / &nbsp; ${r ? job.name : 'Job paused'}</small>
 ${line}
 ${r?.success && next != null && unlockedPhone(file, next) ? '<small>Line open · ' + (next >= firstFinale ? 'Crossed Lines · ' : '') + phones[next].name + ' · P</small>' : ''}
 ${!r ? button('resume', 'Resume job', 'go') : r.success && job.phone == null ? button('browse', 'Next jobs →', 'go') : ''}
 ${!r ? button('files', 'Saved shifts · K') : ''}
 ${button(job.phone != null ? 'phone' : 'play', 'Retry job', r && !r.success ? 'go' : '')}
 ${button('leave', r ? 'Return to shift' : 'Abandon job & return', job.phone != null && r?.success ? 'go' : '')}</div>`
}
function territory(busy) {
  const switcher = `<div class="turf-switch"><button data-act="courses" aria-pressed="${!circuit && !city}">District races</button><button data-act="circuit" aria-pressed="${circuit}">Street bouts · ${file.bouts.filter(Boolean).length}/6</button><button data-act="lights" aria-pressed="${city}">City Lights · ${file.lights.filter(Boolean).length}/3</button></div>`
  return (
    switcher +
    (city
      ? lightsBoard(file, busy)
      : circuit
        ? boutMenu(file, zone, busy)
        : turfBoard(
            file,
            zone,
            busy,
            !busy &&
              !world.p.air &&
              !world.p.boat &&
              !world.room &&
              !world.exiting &&
              !world.p.deck,
          ))
  )
}
function show() {
  const turfBusy = busy || world.taxi || world.getaway
  board.hidden = false
  board.style.setProperty(
    '--ink',
    overtime || active?.overtime
      ? '#ffcd63'
      : freight || active?.trailer
        ? carrier.color
        : radio
          ? '#ffce76'
          : workshop || rescue || boosts || turf
            ? '#58ffda'
            : crews[crew].color,
  )
  board.innerHTML = `<div class="dispatch-shell ${active || world.rescue || world.boostRun ? 'compact' : ''}">
 <div class="mast"><div><small>Nightshift &nbsp; / &nbsp; NYC</small><h2>Dispatch</h2></div>
 <div class="balance"><small>${saves.available ? 'Balance' : 'Session only'}</small><b>${cash(file.cash)}</b></div>
 <button data-act="close" aria-label="Close dispatch">${closeIcon}</button></div>
 ${
   world.rescue
     ? rescueSummary(world)
     : world.boostRun
       ? boostSummary(world)
       : active
         ? summary() + scoreLine(active.result) + chapterLink(file, active)
         : `<nav>${button('jobs', 'Crew jobs &nbsp; ' + file.best.filter(Boolean).length + '/9', radio || workshop || rescue || boosts || turf || freight || overtime ? '' : 'selected')}${button('turf', 'Turf', turf ? 'selected' : '')}${button('boosts', 'Boost runs', boosts ? 'selected' : '')}${button('rescue', 'Rescue', rescue ? 'selected' : '')}${button('freight', 'Freight', freight ? 'selected' : '')}${button('garage', 'Garage', workshop ? 'selected' : '')}${button('radio', 'Radio', radio ? 'selected' : '')}${button('arcade', 'Overtime', overtime ? 'selected' : '')}</nav>
 ${overtime ? arcadeBoard(file, turfBusy) : freight ? manifest(turfBusy) : radio ? album(file.radio, track, turfBusy, inCar(world)) : turf ? territory(turfBusy) : rescue ? rescueOffers(world, unit) : boosts ? boostOffers(world) : workshop ? garage() : listings()}`
 }</div>`
  paintOffers(board, fleet)
  const focus = board.querySelector('.go') ?? board.querySelector('button')
  focus.focus({ preventScroll: true })
}
export function openBoard(game, save, callback, sprites, openTurf = false) {
  radio = game.contract?.job.episode != null
  city = !!game.contract?.lights
  turf = openTurf
  if (turf) workshop = false
  circuit = game.contract?.job.bout != null
  zone =
    game.contract?.job.bout ??
    game.contract?.job.turf ??
    Math.max(0, localDistrict(game.p))
  world = game
  fleet = sprites
  freight = false
  overtime = !!game.contract?.overtime
  rescue = !turf && !game.contract && policeCar(game.p) && !game.heat
  if (rescue) workshop = false
  unit = rescue ? 'patrol' : 'ambulance'
  boosts = false
  commit = save
  action = callback
  active = game.contract
  busy = game.heat || game.clock < game.resetUntil || game.room?.to
  if (active) {
    if (radio) track = active.job.episode
    workshop = false
    current = active.i
    crew = active.job.client ?? Math.floor(current / 3)
    if (active.result) {
      settle(file, active)
      commit()
    }
  }
  show()
}
export function closeBoard() {
  board.hidden = true
  action(active?.result ? 'leave' : 'resume')
}
board.onclick = (e) => {
  const op = e.target.closest('button')?.dataset.act
  if (!op) return
  if (op.startsWith('load')) {
    board.hidden = true
    action('freight', Number(op.slice(4)))
    return
  }
  if (op === 'manifest') {
    world = action('restore')
    active = null
    busy = false
    freight = true
    return show()
  }
  if (op === 'works' || op === 'yard' || op === 'tow') {
    board.hidden = true
    action(op)
    return
  }
  if (op === 'cut' && active?.trace) {
    board.hidden = true
    action(op, active.job.cut)
    return
  }
  if (op.startsWith('stage')) {
    board.hidden = true
    action('stage', Number(op.slice(5)))
    return
  }
  if (op === 'arcadeBrowse') {
    world = action('restore')
    active = null
    busy = world.heat || world.clock < world.resetUntil || world.room?.to
    overtime = true
    return show()
  }
  if (op === 'phone') {
    board.hidden = true
    action(op, active.job.phone)
    return
  }
  if (op === 'episode') {
    board.hidden = true
    action(op, track)
    return
  }
  if (op.startsWith('track')) track = Number(op.slice(5))
  if (op === 'tuner') return action('tuner')
  if (op === 'mix') {
    file.radio.muted = !file.radio.muted
    commit()
  }
  if (op === 'album') {
    if (active.result?.success) track = Math.min(2, track + 1)
    world = action('restore')
    active = null
    busy = world.heat || world.clock < world.resetUntil || world.room?.to
  }
  if (op.startsWith('chapter')) {
    board.hidden = true
    action('chapter', Number(op.slice(7)))
    return
  }
  if (op.startsWith('district')) {
    zone = Number(op.slice(8))
    city = false
    circuit = true
    return show()
  }
  if (op === 'courses' || op === 'circuit' || op === 'lights') {
    city = op === 'lights'
    circuit = op === 'circuit'
    return show()
  }
  if (op === 'bout') {
    board.hidden = true
    action('bout', zone)
    return
  }
  if (op.startsWith('race') || op === 'visitPit') {
    board.hidden = true
    if (op === 'visitPit') action('visitPit', zone)
    else action('race', { id: zone, team: Number(op.slice(4)) })
    return
  }
  if (op.startsWith('zone')) zone = Number(op.slice(4))
  if (op === 'turfBrowse' || op === 'lightsBrowse') {
    city = op === 'lightsBrowse'
    if (city) circuit = false
    world = action('restore')
    active = null
    busy = world.heat || world.clock < world.resetUntil || world.room?.to
    turf = true
  }
  if (op.startsWith('beat')) {
    board.hidden = true
    action('beat', Number(op.slice(4)))
    return
  }
  if (['fire', 'ambulance', 'patrol'].includes(op)) {
    unit = op
    return show()
  }
  if (op.startsWith('call') || op === 'endCall') {
    board.hidden = true
    action(op === 'endCall' ? 'endCall' : 'call', Number(op.slice(4)))
    return
  }
  if (op.startsWith('raid') || op === 'abandon') {
    board.hidden = true
    action(op === 'abandon' ? 'abandon' : 'raid', Number(op.slice(4)))
    return
  }
  if (op === 'close') return closeBoard()
  if (op === 'resume' || op === 'leave' || op === 'play' || op === 'files') {
    board.hidden = true
    action(op, current)
    return
  }
  if (op === 'browse') {
    world = action('restore')
    active = null
    busy = false
    if (current % 3 < 2 && !locked(file, current + 1)) current++
  }
  if (
    [
      'garage',
      'jobs',
      'boosts',
      'rescue',
      'turf',
      'radio',
      'freight',
      'arcade',
    ].includes(op)
  ) {
    overtime = op === 'arcade'
    freight = op === 'freight'
    radio = op === 'radio'
    if (radio) track = Math.min(2, file.radio.best.filter(Boolean).length)
    turf = op === 'turf'
    rescue = op === 'rescue'
    boosts = op === 'boosts'
    workshop = op === 'garage'
  }
  if (op.startsWith('crew')) {
    crew = Number(op.slice(4))
    current = crew * 3
    while (current % 3 < 2 && file.best[current] && !locked(file, current + 1))
      current++
  }
  if (op.startsWith('job') && op !== 'jobs') current = Number(op.slice(3))
  if (op.startsWith('buy') && buy(file, upgrades[Number(op.slice(3))].id))
    commit()
  show()
}
