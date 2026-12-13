import { docks } from './places.js'
import { ferries, dwell } from './harbor.js'
import {
  passage,
  bonus,
  localLeg,
  boardFerry,
  takeHelm,
  ferryGoal,
  endFerry,
  nearSlip,
} from './ferry.js'
import { shuttleWarning } from './shuttle.js'
import './ferry.css'
const panel = document.getElementById('shuttle')
const name = (id) =>
  docks[id].name
    .replace(' Landing', '')
    .replace('Hudson · ', '')
    .replace('South Street Seaport', 'Seaport')
function lineCard(g, line, id) {
  const f = g.ferry
  if (f && f.line !== id) return ''
  const start = f ? f.leg : localLeg(g, line)
  const legs = line.legs.slice(start).concat(line.legs.slice(0, start))
  const fare = line.legs.reduce((s, l) => s + l.pay, bonus)
  const row = legs.map((l) => '<li>' + name(l.from) + '</li>').join('')
  const meter = f
    ? f.ride
      ? 'Passenger'
      : f.served + '/' + legs.length + ' · $' + f.cash
    : '$' + fare.toLocaleString('en-US')
  const actions = f
    ? '<button data-boat="resume">Resume</button>' +
      (f.ride
        ? '<button data-boat="helm">Take the helm</button>'
        : '<button data-boat="quit">Return to pier</button>')
    : '<button data-boat="ride">Ride</button><button data-boat="pilot">Pilot</button>'
  return (
    '<article data-line="' +
    id +
    '" style="--line:' +
    line.color +
    '"><div><strong>' +
    line.code +
    '</strong><b>' +
    line.name +
    '</b><span>' +
    meter +
    '</span></div><ol>' +
    row +
    '</ol><div>' +
    actions +
    '</div></article>'
  )
}
export function openFerry(g, done) {
  const f = g.ferry
  const warning = f ? '' : shuttleWarning(g)
  const info = f
    ? f.ride
      ? 'Press F to get off at a pier or request the next stop. Taking the helm mid-crossing starts paid service at the next pier.'
      : 'Pass through each buoy ring. Hold the brake inside the pier ring for 1.5 seconds. Returning early keeps completed fares.'
    : 'Ride for free or pilot a loop. Follow the buoys and stop inside the ring at each pier. Prices include a $' +
      bonus +
      ' loop bonus.'
  panel.classList.add('river-menu')
  const ids = ferries.map((l, i) => i)
  if (!f && g.place?.kind === 'pier') {
    const serves = (id) =>
      ferries[id].legs.some((q) => docks[q.from] === g.place)
    ids.sort((a, b) => Number(serves(b)) - Number(serves(a)))
  }
  panel.innerHTML =
    '<header><div><small>Harbor service &nbsp; / &nbsp; ' +
    g.crossings +
    ' paid stops</small><h2 id="bus-title">River ferries</h2></div><button data-boat="close" aria-label="Close ferry menu">×</button></header><p>' +
    (warning || info) +
    '</p>' +
    (warning ? '' : ids.map((i) => lineCard(g, ferries[i], i)).join(''))
  function close(change = false) {
    panel.oncancel = panel.onclick = panel.onkeydown = null
    panel.close()
    panel.classList.remove('river-menu')
    done(change)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyI' && !e.repeat) {
      e.stopPropagation()
      close()
    }
  }
  panel.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const op = button.dataset.boat
    if (op === 'close') return close()
    if (op === 'helm') takeHelm(g)
    else if (op === 'quit') endFerry(g)
    else if (op === 'ride' || op === 'pilot') {
      const id = Number(button.closest('article').dataset.line)
      if (!boardFerry(g, id, op === 'ride')) {
        panel.querySelector('p').textContent =
          'Make room to leave your car before boarding.'
        return
      }
    }
    close(true)
  }
  panel.showModal()
  panel.scrollTop = 0
}
export function ferryHUD(g, write) {
  const f = g.ferry
  const hud = document.getElementById('hud')
  hud.classList.toggle('on-ferry', !!f)
  hud.classList.toggle('passenger', !!f?.ride)
  const options = document.getElementById('ferryOptions')
  options.hidden = !f && (g.contract || g.place?.kind !== 'pier')
  write('ferryLabel', f ? 'Ferry options' : 'River ferries')
  if (!f) return
  const l = ferries[f.line],
    q = ferryGoal(f)
  hud.style.setProperty('--ferry-color', l.color)
  const berthed = f.ride && f.age < dwell
  const leg = passage(f)
  const state = f.ride
    ? berthed
      ? 'Boarding'
      : f.requested
        ? 'Stop requested'
        : 'Next pier'
    : f.partial
      ? 'Takeover'
      : f.served + '/' + l.legs.length + ' · $' + leg.pay
  write('run', l.code + ' · ' + state)
  const task = f.ride
    ? name(berthed ? leg.from : leg.to)
    : f.loading
      ? 'Boarding…'
      : q.berth
        ? 'Stop · ' + name(leg.to)
        : 'Buoy ' +
          (f.gate + 1) +
          '/' +
          (leg.gates.length - 1) +
          ' · ' +
          name(leg.to)
  write('task', task)
  if (!f.ride) {
    const near = nearSlip(g.p)
    document.getElementById('useCar').disabled = !near
    write(
      'carAction',
      !near ? 'Find a pier' : g.p.speed > 20 ? 'Slow to dock' : 'Get off',
    )
  } else {
    document.getElementById('useCar').disabled = false
    write(
      'carAction',
      berthed ? 'Get off' : f.requested ? 'Stay aboard' : 'Request stop',
    )
  }
}
