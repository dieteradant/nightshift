import { bodyFor } from './vehicles.js'
import { specs } from './models.js'
import { condition, finishes } from './service.js'
import { constrain } from './game.js'
import {
  prices,
  storeCar,
  storeWarning,
  expand,
  driveOut,
  setStarter,
  releaseCar,
  insideGarage,
  enterGarage,
  door,
  streetCopy,
  selectedSpace,
  syncCars,
  freeToVisit,
} from './lockup.js'
import './lockup.css'

const dollars = (n) => '$' + n.toLocaleString('en-US')
export function garageButton(g) {
  const { cars, capacity } = g.lockup
  return (
    '<button data-service="garage">Private garage · ' +
    cars.filter(Boolean).length +
    '/' +
    capacity +
    '</button>'
  )
}
export function garageLink(g) {
  const lot = g.lockup
  const titles = lot.cars
    .map((c, i) => (c ? (lot.starter === i ? '★ ' : '') + specs(c).name : ''))
    .filter(Boolean)
  const label = titles.length
    ? titles.join(' · ')
    : 'Keep your cars across shifts. First space free.'
  const link = insideGarage(g)
    ? 'R to manage spaces'
    : !freeToVisit(g) || g.p.damage >= 100
      ? 'Visit in free play'
      : `<button data-act="works">${g.p.onFoot ? 'Visit garage' : 'Go to Motor Works'} →</button>`
  return `<div class="lot-link"><div><b>Private garage &nbsp; ${titles.length}/${lot.capacity}</b><p>${label}</p></div>${link}</div>`
}
export function garageHUD(g, write) {
  if (!insideGarage(g)) return
  const i = selectedSpace(g),
    car = g.lockup.cars[i]
  let action = 'Exit to street'
  if (car) action = (streetCopy(g, i) ? 'Recall ' : 'Drive ') + specs(car).name
  write('carAction', action)
  write(
    'run',
    'Private garage · ' +
      g.lockup.cars.filter(Boolean).length +
      '/' +
      g.lockup.capacity,
  )
  write(
    'task',
    i < 0
      ? 'Walk to a space'
      : car
        ? action
        : i < g.lockup.capacity
          ? 'Empty · Store a car outside'
          : 'Expand at the wrench',
  )
}
function space(g, i, selected) {
  const lot = g.lockup,
    c = lot.cars[i],
    free = i < lot.capacity,
    active = streetCopy(g, i)
  const title = c ? specs(c).name : free ? 'Empty' : 'Locked'
  const state = c
    ? active === g.p
      ? 'Driving'
      : active
        ? 'Parked'
        : 'Stored'
    : free
      ? 'Open'
      : dollars(prices[i])
  return `<button data-space="${i}" aria-pressed="${selected === i}" style="--coat:${finishes[c?.finish]?.[1] || '#7cefd7'}">
    <small>0${i + 1} ${i === lot.starter ? '★' : ''}</small>
    ${c ? `<canvas width="170" height="210"></canvas>` : '<em>' + (free ? '+' : '–') + '</em>'}
    <b>${title}</b><span>${state}</span></button>`
}
function op(key, label, primary = false, enabled = true) {
  return `<button data-service="${key}" ${enabled ? '' : 'disabled'} class="${primary ? 'primary' : ''}">${label}</button>`
}
export function privateGarage(panel, g, sprites, save, close, back) {
  syncCars(g)
  const lot = g.lockup,
    p = g.p
  const near = selectedSpace(g)
  const empty = lot.cars.findIndex((c, i) => !c && i < lot.capacity)
  let id =
    p.space ??
    (near >= 0
      ? near
      : !p.onFoot && empty >= 0
        ? empty
        : Math.max(0, lot.cars.findIndex(Boolean)))
  let confirm = false
  function show(error = '') {
    const c = lot.cars[id],
      active = streetCopy(g, id),
      price = prices[id]
    const open = id < lot.capacity
    const here = door(g),
      warn = storeWarning(g)
    let tip = '',
      buttons = ''
    if (!here)
      tip = 'Visit a striped Motor Works bay in free play with no police heat.'
    else if (!p.onFoot && p.speed > 12) tip = 'Stop the car in the bay.'
    else if (!open) {
      const next = lot.capacity === id
      tip = next
        ? 'Use this extra space at all 20 Motor Works bays.'
        : 'Unlock space 02 first.'
      if (next)
        buttons = op(
          'expand',
          'Unlock space · ' + dollars(price),
          true,
          g.money >= price,
        )
    } else if (active === p && confirm) {
      tip =
        'This car will stay with you until the end of the shift. You can register it again at Motor Works.'
      buttons =
        op('release', 'Remove from garage', true) + op('cancel', 'Cancel')
    } else {
      if (p.onFoot && c) {
        tip = active?.blaze
          ? 'Wait for the fire to go out.'
          : c.damage >= 100
            ? 'The engine is disabled. Collect the car and press R for repairs.'
            : active
              ? 'Recall moves your parked car here.'
              : 'Drive out at ' + here.name + '.'
        buttons += op(
          'drive',
          (active ? 'Recall ' : 'Drive ') + specs(c).name + ' →',
          true,
          !active?.blaze,
        )
      } else if (!p.onFoot && (!c || active === p)) {
        tip =
          warn ||
          (p.space != null && id !== p.space
            ? 'Return this car to space 0' + (p.space + 1) + '.'
            : 'Keep the finish, damage and nitro. You’ll step out inside the garage.')
        if (!warn && (p.space == null || p.space === id))
          buttons += op(
            'store',
            'Store ' + specs(p).name + ' · 0' + (id + 1),
            true,
          )
      } else if (c) tip = 'Return on foot to drive this car.'
      else
        tip =
          'Drive a car into the striped service bay and press R to store it.'
      if (c) {
        buttons += op(
          'starter',
          lot.starter === id
            ? '★ Reset to the standard courier car'
            : 'Start new shifts with ' + specs(c).name,
          false,
          lot.starter === id || c.damage < 100,
        )
        if (active === p) buttons += op('forget', 'Free this space…')
      }
    }
    const detail = c
      ? `${finishes[c.finish][0]} · ${condition(c)}% condition · ${Math.round(c.fuel)}% nitro`
      : 'Space 0' + (id + 1) + ' · ' + (open ? 'Available' : 'Expansion')
    panel.innerHTML = `
    <div class="shop-head"><div><small>Motor Works</small><h2>Private garage</h2></div>
    <strong>${dollars(g.money)}</strong><button data-service="close" aria-label="Close garage"><svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg></button></div>
    <div class="lot-grid">${prices.map((_, i) => space(g, i, id)).join('')}</div>
    <div class="lot-detail">${detail}</div><p role="status">${error || tip}</p>
    ${buttons}
    ${here && p.onFoot && !g.room ? op('walk', 'Walk inside →') : ''}
    ${insideGarage(g) ? op('floor', 'Back to garage floor') : op('back', '← ' + (p.onFoot ? 'Salvage' : 'Service & directions'))}`
    for (const canvas of panel.querySelectorAll('canvas')) {
      const i = Number(canvas.parentElement.dataset.space)
      const sprite = bodyFor(sprites, lot.cars[i])
      const ctx = canvas.getContext('2d')
      ctx.translate(85, 105)
      ctx.rotate(0.39)
      ctx.drawImage(sprite.canvas, -107, -158, 214, 316)
    }
    panel.scrollTop = 0
    if (!panel.open) panel.showModal()
  }
  panel.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    if (button.dataset.space != null) {
      id = Number(button.dataset.space)
      confirm = false
      return show()
    }
    const key = button.dataset.service
    if (key === 'close' || key === 'floor') return close()
    if (key === 'back') return back()
    if (key === 'forget' || key === 'cancel') {
      confirm = key === 'forget'
      return show()
    }
    if (
      (key === 'expand' && expand(g)) ||
      (key === 'starter' && setStarter(g, id)) ||
      (key === 'release' && confirm && releaseCar(g, id))
    ) {
      confirm = false
      save(g.money)
      return show()
    }
    if (
      (key === 'drive' && driveOut(g, id, constrain)) ||
      (key === 'store' && storeCar(g, id, constrain)) ||
      (key === 'walk' && enterGarage(g))
    ) {
      save(g.money)
      return close()
    }
    show('The curb is blocked. Move a little or try another service bay.')
  }
  show()
}
