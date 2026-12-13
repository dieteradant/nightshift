import {
  isCab,
  hire,
  offers,
  quote,
  tip,
  taxiWarning,
  endTaxi,
} from './taxi.js'
import {
  hail,
  pickupAreas,
  cabGoal,
  cabAction,
  rideWarning,
  localPickup,
  visitPickup,
} from './cab-rides.js'
import { route, constrain } from './game.js'
import './taxi.css'

const panel = document.getElementById('taxi')
const cabArt = `<svg viewBox="0 0 220 84" aria-hidden="true">
<defs><pattern id="checkers" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0h4v4H0zM4 4h4v4H4z"/></pattern></defs>
<ellipse cx="112" cy="72" rx="100" ry="5" fill="#050912"/>
<path fill="#ffb512" d="M16 59V39l29-5 24-19 6-2h54l9 3 28 20 33 5 8 7 1 14H16z"/>
<path fill="#ffd95e" d="M16 39l30-6 24-19 6-2h54l9 3 28 20 32 5 6 6-189-2z"/>
<path fill="#101d2f" d="m55 34 19-17h24v17zm48-17h26l7 3 21 15-54-1z"/>
<path fill="#46617a" d="M78 17h17L77 34H60zm44 0h6l6 3-16 14h-14z"/>
<path fill="#fff5c3" d="m90 12 3-8h22l3 8zM196 47h10l2 5h-9z"/>
<path fill="#ee4540" d="M16 43h8v9h-8z"/>
<path fill="#c87a07" d="M15 57h193v7H15z"/>
<path fill="url(#checkers)" d="M59 44h102v8H59z"/>
<path stroke="#172234" stroke-width="2" d="M69 40h8m33 0h8M14 60h15m159 0h22"/>
<g fill="#060911" stroke="#151b29" stroke-width="3"><circle cx="45" cy="62" r="13"/><circle cx="174" cy="62" r="13"/></g>
<g fill="#324054" stroke="#d7e4ea" stroke-width="3"><circle cx="45" cy="62" r="6"/><circle cx="174" cy="62" r="6"/></g>
</svg>`

function driver(game, choices) {
  const active = game.taxi,
    local = isCab(game.p)
  const warning = taxiWarning(game)

  const intro = active
    ? 'Stop inside the yellow circle. Keep the ride smooth and beat the clock for a bigger tip.'
    : warning ||
      (!choices.length
        ? 'Drive to a connected city street to find fares.'
        : local
          ? 'Choose a passenger for your cab. Stop in the yellow circle to pick them up.'
          : 'Choose a stand to borrow a cab. Your car stays parked here. Stop in the yellow circle to pick up your rider.')
  const title = active ? 'On duty' : local ? 'Local fares' : 'Taxi stands'
  const stats =
    game.trips +
    ' ' +
    (game.trips === 1 ? 'trip' : 'trips') +
    '  ·  $' +
    game.fares.toLocaleString('en-US') +
    ' earned'
  return (
    header(title) +
    `
  ${active ? '' : tabs(false)}
  <p>${intro}</p>
  ${choices
    .map((o, i) => {
      const { from, to, base, limit } = quote(o, route)
      return `<button data-cab="${i}" class="fare">
    <i>0${i + 1}</i><span><b>${o.name}</b><span>${local ? 'Pickup at ' + from.name : from.name + ' → ' + to.name}</span></span>
    <strong>$${base}<span>${limit}s + tip</span></strong></button>`
    })
    .join('')}
  ${
    active
      ? `<div class="fare"><span><b>${game.phase}</b><span>${active.riding ? Math.max(0, Math.ceil(active.limit - active.time)) + 's left for full time bonus' : 'Passenger waiting'}</span></span>
    <strong>$${active.base}<span>+ $${tip(active)} tip</span></strong></div>
    <button data-cab="resume">Keep driving</button>
    <button data-cab="end">End duty · Cancel fare</button>`
      : ''
  }
  <div class="cab-total"><small>Shift total</small><b>${stats}</b></div>`
  )
}
function header(title) {
  return `<div class="cab-top"><div><small>NYC • Yellow cab</small><h2 id="cab-title">${title}</h2></div>${cabArt}
  <button data-cab="close" aria-label="Close taxi menu"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>
`
}
function tabs(ride) {
  return `<div class="cab-tabs"><button data-cab="drive" aria-pressed="${!ride}">Drive</button><button data-cab="ride" aria-pressed="${ride}">Ride</button></div>`
}
const price = (n) => (n ? '$' + n : 'Free')
function passenger(game, areas, message) {
  const b = game.shuttle
  if (b?.cab) {
    const title = b.car ? 'In transit' : 'Pickup'
    const drop = cabGoal({ ...b, car: b.car || b.incoming })
    const action = !b.car
      ? 'Cancel pickup'
      : b.hold || !b.car.speed
        ? 'Get out'
        : b.requested
          ? 'Stay aboard'
          : 'Get out early'
    return (
      header(title) +
      `<p>${b.car ? 'Your driver follows traffic and stops at lights.' : 'Wait at the curb to board. You can cancel for free.'}</p>
 <div class="fare"><span><b>${drop.name}</b><span>${b.requested ? 'Stopping early' : 'Destination'}</span></span><strong>${price(b.price)}<span>${b.car ? 'Boarded' : 'On boarding'}</span></strong></div>
 <button data-cab="resume">Resume</button><button data-cab="action">${action}</button>`
    )
  }
  const warning = rideWarning(game)
  const pick = !areas && localPickup(game)
  const top = header(pick ? 'Where to?' : 'Hail a cab') + tabs(true)
  if (warning) return top + `<p>${warning}</p>`
  const wallet = `<div class="cab-total"><small>${game.cabTrips ? 'Pay on boarding' : 'First ride free'}</small><b>$${game.money.toLocaleString('en-US')} in cash</b></div>`
  if (!pick)
    return (
      top +
      `<p>${message || 'Jump to a pickup area or press T on the sidewalk as a yellow cab approaches. Your car stays parked.'}</p>` +
      pickupAreas
        .map(
          (a, i) =>
            `<button class="fare" data-cab="area/${i}"><i>0${i + 1}</i><b>${a.name}</b><strong>→</strong></button>`,
        )
        .join('') +
      wallet
    )
  return (
    top +
    `<p>Board on <b>${pick.q.name}</b>. Choose a destination and wait by the curb.</p>` +
    pick.choices
      .map(
        ({ goal, ids, cost }, i) =>
          `<button class="fare" data-cab="ride/${i}" ${cost > game.money ? 'disabled' : ''}><i>0${i + 1}</i><span><b>${goal.name}</b><span>${ids.length - 1} ${ids.length === 2 ? 'intersection' : 'intersections'}</span></span><strong>${price(cost)}${cost > game.money ? '<span>Need cash</span>' : ''}</strong></button>`,
      )
      .join('') +
    '<button data-cab="areas">Other pickups</button>' +
    wallet
  )
}
export function openTaxi(game, done) {
  let moved = false,
    choices = []
  function draw(ride, areas = false, message = '') {
    choices = ride || game.taxi || taxiWarning(game) ? [] : offers(game)
    panel.innerHTML = ride
      ? passenger(game, areas, message)
      : driver(game, choices)
    panel.scrollTop = 0
  }
  draw(!!game.shuttle?.cab || !!localPickup(game))
  function close(changed = false) {
    panel.onkeydown = panel.onclick = panel.oncancel = null
    panel.close()
    done(changed || moved)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyT' && !e.repeat && !e.metaKey && !e.ctrlKey) {
      e.stopPropagation()
      close()
    }
  }
  panel.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.cab
    if (!op) return
    if (op === 'ride' || op === 'drive' || op === 'areas')
      return draw(op !== 'drive', op === 'areas')
    if (op.startsWith('area/')) {
      if (!visitPickup(game, Number(op.slice(5)), constrain))
        return draw(true, true, 'No clear curb right now. Try another area.')
      moved = true
      return draw(true)
    }
    if (op.startsWith('ride/')) return close(hail(game, Number(op.slice(5))))
    if (op === 'action') {
      cabAction(game, constrain)
      return close(true)
    }
    if (op === 'end') {
      endTaxi(game)
      close(true)
    } else if (choices[op]) close(hire(game, choices[op], route))
    else close()
  }
  panel.showModal()
}
