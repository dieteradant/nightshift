import { outdoors, footPowers } from './foot-powers.js'
import { canCollect } from './precincts.js'
import { powers, driving } from './powers.js'
import './powers.css'
import './recovery.css'
import { nearestSite, supplies, sites, available } from './recovery.js'

const el = (id) => document.getElementById(id)
const icon = (type) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="${supplies[type].color}" fill-rule="evenodd" d="${supplies[type].path}"/></svg>`
export function setupVitals() {
  el('vitals').innerHTML =
    ['kit', 'armor', 'life']
      .map((type) => `<span>${icon(type)}<b id="v-${type}"></b></span>`)
      .join('') + '<kbd>H</kbd>'
}
export function vitalsHUD(game, write) {
  const { health, armor, lives } = game.vitals
  const foot = game.p.onFoot
  const item = foot ? game.footPower : game.power
  const power = el('power')
  power.hidden = !item || !(foot ? outdoors(game) : driving(game))
  if (!power.hidden) {
    const type = supplies[item.type]
    if (power.dataset.kind !== item.type) {
      power.dataset.kind = item.type
      power.style.setProperty('--tone', type.color)
      el('powerIcon').innerHTML = icon(item.type)
      write('powerName', type.name)
    }
    power.disabled = !!item.until
    const left = item.until - game.clock
    write(
      'powerTime',
      item.until ? Math.ceil(left) + 's' : item.left ? '×' + item.left : 'Use',
    )
    power.style.setProperty('--charge', item.until ? left / type.duration : 1)
  }
  const button = el('vitals')
  write('v-kit', String(health))
  write('v-armor', String(armor))
  write('v-life', String(lives))
  const label =
    'Health ' +
    health +
    ', armor ' +
    armor +
    ', lives ' +
    lives +
    '. Street supplies (H)'
  if (button.title !== label) {
    button.title = label
    button.setAttribute('aria-label', label)
  }
  button.classList.toggle('low', health <= 25)
  el('hud').classList.toggle('injury', game.hurtUntil > game.clock)
}
export function openSupplies(game, back) {
  const panel = el('supplies'),
    { p, vitals: v } = game
  const locked =
    game.rescue ||
    game.boostRun ||
    game.room ||
    game.contract ||
    game.shuttle ||
    game.taxi ||
    game.getaway ||
    p.boat
  const info = locked
    ? 'Routes are available outdoors during free play and courier runs.'
    : 'Choose a route, then walk onto the marker to collect. Press F to leave your car.'
  const row = (type) => {
    const s = game.goal?.supply === type ? game.goal : nearestSite(game, type),
      { stat, amount, name } = supplies[type]
    const active = s && s.key === v.track
    const foot = footPowers[type]
    const full = stat && v[stat] >= (stat === 'lives' ? 5 : 100)
    const meter = s
      ? Math.round(Math.hypot(s.x - p.x, s.y - p.y) / 9) + ' m'
      : ''
    const detail = s ? s.name : type === 'life' ? 'All collected' : 'Restocking'
    const effect =
      type === 'amnesty'
        ? 'Lose 1★'
        : foot
          ? foot.duration + 's · ' + foot.effect
          : (powers[type]?.effect ??
            (type === 'clinic'
              ? 'Full health'
              : '+' + amount + ' ' + (type === 'life' ? 'life' : stat)))
    return `<button data-track="${s?.key || ''}" data-kind="${type}" aria-pressed="${!!active}" ${(locked && (type !== 'amnesty' || !game.getaway)) || !s || ((full || (powers[type] && game.power?.until) || (foot && game.footPower?.until)) && !active) ? 'disabled' : ''}>${icon(type)}<span><b>${name}</b><small>${effect} · ${detail}</small></span><strong>${active ? 'Cancel' : full ? 'Full' : meter}</strong></button>`
  }
  const stars = sites.filter((s) => s.supply === 'life')
  panel.innerHTML = `<button aria-label="Close supplies" class="sup-close" autofocus>×</button><small>Nightshift &nbsp; / &nbsp; ${v.lives} of 5 lives</small><h2>Street supplies</h2>
 <div class="supply-tabs"><button data-page="health">Health</button><button data-page="foot">On foot</button><button data-page="cars">Vehicles</button></div>
 <div id="sup-health"><p>${canCollect(game) ? 'Cross a blue star on foot or by car to lose one wanted star. Each pickup returns after 90 seconds.' : info}</p>
 ${canCollect(game) ? row('amnesty') : ''}
 ${['armor', 'kit', 'clinic', 'life'].map(row).join('')}
 <div class="sup-tally">${icon('life')} ${stars.filter((s) => !available(game, s)).length} / ${stars.length} stars found this shift</div></div>
 <div id="sup-foot"><p>${locked ? info : game.footPower?.until ? footPowers[game.footPower.type].name + ' is active for ' + Math.ceil(game.footPower.until - game.clock) + 's. You can pick another route when it ends.' : 'Walk onto a marker. Press X or tap the item to use it on foot. ' + (game.footPower ? 'A new pickup replaces ' + footPowers[game.footPower.type].name + '.' : 'Your vehicle keeps its own slot.')}</p>
 ${Object.keys(footPowers).map(row).join('')}
 <div class="sup-tally">Timers keep running while you drive.</div></div>
 <div id="sup-cars"><p>${locked ? info : game.power?.until ? 'Wait for ' + powers[game.power.type].name + ' to expire before picking another route.' : 'Drive over a marker to collect. Press X or tap the power-up to use it. ' + (game.power ? 'Following a new route swaps ' + powers[game.power.type].name + ' at pickup.' : 'You can carry one at a time.')}</p>
 ${Object.keys(powers).map(row).join('')}
 <div class="sup-tally">Also sold at Motor Works</div></div>`
  function show(page) {
    for (const btn of panel.querySelectorAll('[data-page]')) {
      const yes = btn.dataset.page === page
      btn.setAttribute('aria-pressed', String(yes))
      el('sup-' + btn.dataset.page).hidden = !yes
    }
  }
  show(
    powers[game.goal?.supply]
      ? 'cars'
      : footPowers[game.goal?.supply]
        ? 'foot'
        : 'health',
  )
  function close() {
    panel.close()
    back()
  }
  panel.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn || btn.disabled) return
    if (btn.dataset.page) return show(btn.dataset.page)
    const key = btn.dataset.track
    if (key) {
      game.findBay = false
      v.track = v.track === key ? null : key
    }
    close()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyH' && !e.repeat) {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  }
  panel.showModal()
}
export function shiftOver(game, restart, files) {
  const panel = el('supplies')
  panel.innerHTML = `<small>Nightshift &nbsp; / &nbsp; No lives left</small><h2>Shift over</h2>
 <p>${game.job} courier runs · ${game.trips} fares · $${game.money.toLocaleString('en-US')} in the bank</p>
 <p>Start with three lives. Your cash, garage and crew standings carry over.</p>
 <button id="freshShift" autofocus>Start a new shift</button><button id="recoverShift">Saved shifts</button>`
  panel.oncancel = (e) => e.preventDefault()
  panel.onclick = null
  panel.onkeydown = null
  el('freshShift').onclick = () => {
    panel.close()
    restart()
  }
  el('recoverShift').onclick = () => {
    panel.close()
    files()
  }
  panel.showModal()
}
