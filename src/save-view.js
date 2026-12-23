import { stopsServed } from './metro.js'
import { timeLeft } from './lights.js'
import { saves } from './saves.js'
import { map } from './render.js'
import { core, district, nearest } from './island.js'
import { onBroadway } from './broadway.js'
import { inPark } from './park.js'
import { local, street, streets } from './game.js'
import './saves.css'

const book = document.getElementById('shiftBook')
const date = (n) =>
  new Date(n).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
const cash = (n) => '$' + n.toLocaleString('en-US')
function location(g) {
  const p = g.p
  if (g.room)
    return g.room.to ? 'Train to ' + g.room.to.name : g.room.place.name
  if (p.boat) return 'Motorboat'
  if (p.deck) return 'Brooklyn Bridge'
  if (inPark(p)) return 'Central Park'
  if (!core(p)) return nearest(p)?.name || district(p)
  if (onBroadway(p)) return 'Broadway'
  const { i, j, dx, dy } = local(p)
  return Math.abs(dx) < Math.abs(dy) ? streets[i] : street(j)
}
function objective(g) {
  if (g.room?.local) {
    const r = g.room.local
    if (r.cab)
      return 'Subway driver · ' + stopsServed(r.cab) + ' · $' + r.cab.earnings
    return (
      'Night Mail · ' +
      (r.parcel === 1 ? 'Parcel aboard' : r.done + ' delivered')
    )
  }
  if (!g.vitals.lives) return 'Shift over'
  if (g.goal?.supply) return 'Supplies · ' + g.goal.name
  if (g.encounters.active?.pocket)
    return g.encounters.active.stage === 'approach'
      ? 'Guard your wallet'
      : 'Recover wallet · ' + cash(g.encounters.active.amount)
  if (g.encounters.active?.aid)
    return (
      'Passenger rescue · ' +
      (g.encounters.active.stage === 'carry' ? 'Reach medic' : 'Free passenger')
    )
  if (g.rescue?.kind === 'patrol') return 'Patrol · ' + g.phase
  if (g.rescue) return 'Rescue · ' + g.phase
  if (g.boostRun) return 'Boost run · ' + g.phase
  if (g.getaway) return 'Getaway • ' + g.heat + '★ • ' + g.phase
  if (g.shuttle?.cab)
    return (g.shuttle.car ? 'Cab ride · ' : 'Hailing · ') + g.phase
  if (g.shuttle) return 'Night bus · ' + g.phase
  if (g.towed) return 'Roadside · ' + g.goal?.name
  if (g.hitched) return 'Free haul · Trailer 0' + (g.hitched.cargoId + 1)
  if (g.taxi) return 'Taxi · ' + g.phase
  const c = g.contract
  if (!c && g.waypoint) return 'Pin · ' + g.waypoint.name
  return c
    ? c.job.name + ' · ' + Math.ceil(timeLeft(c)) + 's left'
    : g.room || g.p.boat || g.returnPoint || g.done || !core(g.p)
      ? 'Free drive'
      : 'Courier ' + (g.job + 1) + ' / ' + g.jobCount + ' · ' + g.phase
}
const close =
  '<button data-slot-action="close" class="corner" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg></button>'
function heading(title, allowClose = true) {
  return (
    '<div class="book-head"><div><small>Nightshift &nbsp; / &nbsp; NYC</small><h2 id="book-title">' +
    title +
    '</h2></div>' +
    (allowClose ? close : '') +
    '</div>'
  )
}
function thumbnail(id, game) {
  const canvas = book.querySelector('#' + id)
  if (canvas) map(canvas.getContext('2d'), game, 180)
}
function present(html, focus) {
  book.innerHTML = html
  if (!book.open) book.showModal()
  book.querySelector(focus)?.focus({ preventScroll: true })
  book.scrollTop = 0
}
function preview(g, n) {
  return `<div class="saved-preview"><canvas width="360" height="360" id="currentMap"></canvas>
 <div><small>${date(n)}</small><b>${location(g)}</b><span>${objective(g)}</span><strong>${cash(g.money)}</strong></div></div>`
}
export function showWelcome(game, saved, play, manage) {
  const resume = () => {
    book.close()
    play()
  }
  book.onclick = (e) => {
    const op = e.target.closest('button')?.dataset.slotAction
    if (op === 'play') resume()
    if (op === 'slots') manage()
  }
  book.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  present(
    heading(game.contract ? 'Job paused' : 'Shift paused', false) +
      preview(game, saved) +
      `<button data-slot-action="play" class="mint">Continue &nbsp; →</button>
 <button data-slot-action="slots">Saved shifts</button>`,
    '[data-slot-action=play]',
  )
  thumbnail('currentMap', game)
}
export function manageSaves(game, shift, back, load) {
  let selected, mode, slot
  const leave = () => {
    book.close()
    back()
  }
  const list = (text = '') => {
    const slots = [1, 2, 3].map((n) => saves.read(n))
    mode = 'list'
    const rows = slots
      .map((data, i) => {
        const filled = data && !data.invalid
        return `<div class="save-row">
    ${filled ? `<canvas width="360" height="360" id="slotMap${i}"></canvas>` : '<div class="empty-map">0' + (i + 1) + '</div>'}
    <div><small>Slot 0${i + 1}${filled ? ' · ' + date(data.saved) : ''}</small>
    <b>${filled ? location(data.game) : data ? 'Unreadable save' : 'Empty slot'}</b>
    <span>${filled ? objective(data.game) + ' · ' + cash(data.career.cash) : 'Save your current shift here'}</span></div>
    <div class="slot-actions">
    ${filled ? `<button data-slot-action="load" data-index="${i}">Load</button>` : ''}
    <button data-slot-action="save" data-index="${i}">Save</button>
    </div></div>`
      })
      .join('')
    present(
      heading('Saved shifts') +
        `
   <p role="status">${text || (saves.conflict ? 'Another tab changed the autosave. Save this shift in a separate slot to keep it.' : !saves.available ? 'Local storage unavailable. Check your browser settings.' : saves.last ? 'Autosaved ' + date(saves.last) + ' · ' + location(game) : 'Choose a slot to save your shift.')}</p>
   ${rows}<button data-slot-action="close" class="mint">Back</button>`,
      'button.corner',
    )
    slots.forEach((s, i) => {
      if (s && !s.invalid) thumbnail('slotMap' + i, s.game)
    })
    return slots
  }
  let slots = list()
  const choose = () => {
    if (mode === 'save') {
      const success = saves.write(game, shift, slot)
      slots = list(
        success
          ? 'Saved in slot 0' + slot + ' · ' + location(game)
          : 'Could not save. Check the available browser storage.',
      )
    } else if (mode === 'load') {
      book.close()
      load(selected)
    }
  }
  book.oncancel = (e) => {
    e.preventDefault()
    if (mode === 'list') leave()
    else slots = list()
  }
  book.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    const op = button.dataset.slotAction
    if (op === 'close') return leave()
    if (op === 'back') {
      slots = list()
      return
    }
    if (op === 'confirm') return choose()
    slot = Number(button.dataset.index) + 1
    selected = slots[slot - 1]
    mode = op
    if (op === 'save' && !selected) return choose()
    const loading = op === 'load'
    const warning = loading
      ? 'This replaces your current autosave, including cash, score, garage cars, lost reels, ghosts, radio unlocks, crew trust, upgrades and any job in progress.'
      : 'This replaces the previous save in this slot.'
    present(
      heading(
        (loading ? 'Load' : 'Overwrite') + ' slot 0' + slot + '?',
        false,
      ) +
        (selected.invalid ? '' : preview(selected.game, selected.saved)) +
        '<p>' +
        warning +
        '</p><button class="mint" data-slot-action="confirm">' +
        (loading ? 'Load shift' : 'Overwrite save') +
        '</button><button data-slot-action="back">Cancel</button>',
      '[data-slot-action=back]',
    )
    if (!selected.invalid) thumbnail('currentMap', selected.game)
  }
}
