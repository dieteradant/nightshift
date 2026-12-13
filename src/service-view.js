import { atlas } from './models.js'
import { sprayTime } from './search.js'
import { powers } from './powers.js'
import { insideGarage } from './lockup.js'
import { garageButton, privateGarage } from './lockup-view.js'
import { specs, collected, models } from './models.js'
import { canScout, quote } from './salvage.js'
import { salvageView } from './salvage-view.js'
import { bodyFor } from './vehicles.js'
import {
  atBay,
  condition,
  finishes,
  service,
  serviceOptions,
} from './service.js'
import './service.css'

const panel = document.getElementById('shop')
const button = document.getElementById('condition')
const dollars = (n) => '$' + n.toLocaleString('en-US')
const status = (p) =>
  condition(p) === 0
    ? 'Engine disabled'
    : condition(p) <= 30
      ? 'Limited speed · Nitro offline'
      : condition(p) <= 45
        ? 'Engine smoking'
        : condition(p) < 100
          ? 'Body damage'
          : 'Ready to drive'
const action = (op, text, enabled, primary = false) =>
  '<button data-service="' +
  op +
  '" class="' +
  (primary ? 'primary' : '') +
  '" ' +
  (enabled ? '' : 'disabled') +
  '>' +
  text +
  '</button>'

export function conditionHUD(game) {
  const p = game.p
  const garage = insideGarage(game)
  button.hidden =
    !garage && !!((p.onFoot && !canScout(game)) || p.boat || game.room)
  if (button.hidden) return
  const busy = !!(
    game.contract ||
    game.shuttle ||
    game.taxi ||
    game.rescue ||
    game.boostRun
  )
  const n = condition(p),
    here = !busy && atBay(p)
  button.disabled = busy
  const label =
    game.heat &&
    !busy &&
    n &&
    !p.onFoot &&
    ![8, 10, 14, 15, atlas].includes(p.style)
      ? 'Respray'
      : here
        ? 'Service'
        : !n && !busy
          ? 'Tow'
          : n <= 30
            ? 'Low'
            : game.findBay
              ? 'Route'
              : ''
  const content = garage
    ? 'Manage garage'
    : p.onFoot
      ? game.scout == null
        ? 'Salvage'
        : 'Find ' + models[game.scout].name
      : (label ? label + ' · ' : '') + n + '%'
  if (
    button.lastElementChild.textContent !== content ||
    button.dataset.mode !== String(busy)
  ) {
    button.dataset.mode = String(busy)
    button.lastElementChild.textContent = content
    button.style.setProperty(
      '--tone',
      n <= 30 ? '#ff6656' : n <= 60 || here ? '#ffbd60' : '#8af5df',
    )
    button.title = garage
      ? 'Private garage (R)'
      : p.onFoot
        ? 'Motor Works · Salvage (R)'
        : status(p) + (busy ? '' : ' · Service (R)')
    button.setAttribute('aria-label', content + ' · ' + button.title)
  }
}

export function openShop(game, sprites, resume, save) {
  function close() {
    // Focus can still be on a dialog button until the next paint. Let a
    // second R keypress reach the game immediately after closing.
    panel.onkeydown = null
    panel.close()
    resume()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      e.stopPropagation()
      close()
    }
  }

  function salvage() {
    salvageView(panel, game, sprites, save, close, () =>
      openShop(game, sprites, resume, save),
    )
  }
  function lot() {
    privateGarage(panel, game, sprites, save, close, () =>
      openShop(game, sprites, resume, save),
    )
  }
  if (insideGarage(game)) return lot()
  if (game.p.onFoot) return salvage()
  const opts = serviceOptions(game)
  if (!opts) return
  const { bay, ready, canTow, tow, repair, paint, warning } = opts
  const p = game.p
  const path = game.bayRoute
  const meters = Math.round(
    path
      .slice(1)
      .reduce(
        (sum, b, i) => sum + Math.hypot(path[i].x - b.x, path[i].y - b.y),
        0,
      ) / 9,
  )
  const escape = opts.escape
  let selected = escape ? (p.finish === 3 ? 5 : 3) : p.finish || 0
  const colors = `
 <div class="shop-paint"><small>Respray</small><b id="finishName"></b></div>
 <div class="swatches">${finishes.map(([name, color], i) => `<button data-tone="${i}" ${escape && (!i || i === p.finish) ? 'disabled' : ''} aria-label="${name}" title="${name}" style="--swatch:${color || 'conic-gradient(#ffbd60,#55e2ff,#af70ff,#ffbd60)'}"></button>`).join('')}</div>
`
  const advice =
    escape &&
    `Stay unseen for ${sprayTime} seconds after changing color to clear all stars. A sighting cancels the escape. You keep the paint.`
  const shop = bay || path.at(-1)
  const patch = condition(p) < 45 && game.money < repair
  panel.innerHTML = `
 <div class="shop-head"><div><small>Nightshift &nbsp; / &nbsp; Motor Works</small><h2>${shop.name}</h2></div>
 <strong>${dollars(game.money)}</strong>
 <button data-service="close" aria-label="Close workshop" autofocus><svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg></button></div>
 <div class="inspection">
 <canvas width="440" height="300"></canvas>
 <div><small>Condition</small><b>${condition(p)}%</b>
 <div class="health"><i style="width:${condition(p)}%"></i></div>
 <span>${status(p)}</span></div></div>
 <div class="spec-line"><strong>${specs(p).name}</strong><span>${specs(p).type} · ${Math.round(specs(p).speed / 4)} mph · ${Math.round(100 * specs(p).grip)}% grip</span></div>
 ${
   escape
     ? `
 <div class="escape-strip"><strong>${game.heat} ★</strong> ${escape.warning || (bay ? 'Out of sight' : 'Pursuit respray')}</div>
 <p>${bay ? advice : 'Follow the gold route. Stop at the wrench while patrols are searching. A respray costs ' + dollars(escape.cost) + '.'}</p>
 ${bay ? colors + action('escape', 'Respray · ' + dollars(escape.cost), !escape.warning, true) : action('route', game.findBay ? 'Cancel service route' : 'Show route · ' + meters + ' m', true, true)}
 ${bay && game.findBay ? action('route', 'Cancel service route', true) : ''}
 `
     : `
 ${
   bay
     ? `
 <p>${warning || (patch ? 'Short on cash? Get a free repair to 45% condition.' : repair > game.money ? 'Earn more cash on deliveries or crew jobs to cover a full repair.' : repair ? 'Full service restores the body, engine and nitro.' : 'Choose a new finish for this car.')}</p>
 ${patch ? action('patch', 'Emergency repair · Free', ready, true) : action('repair', repair ? 'Full service · ' + dollars(repair) : 'No repairs needed', ready && repair && game.money >= repair, true)}
 ${colors}
 ${action('paint', 'Apply finish · ' + dollars(paint), false)}
 <div class="shop-paint"><small>Power-ups</small><b>${game.power ? powers[game.power.type].name + ' equipped' : 'One slot'}</b></div>
 ${
   !game.power
     ? '<div class="shop-powers">' +
       Object.entries(powers)
         .map(
           ([id, item]) =>
             '<button data-power="' +
             id +
             '" style="--power:' +
             item.color +
             '" ' +
             (!ready || p.damage >= 100 || item.price > game.money
               ? 'disabled'
               : '') +
             '><b>' +
             item.name +
             '</b><small>' +
             item.effect +
             '</small><strong>Buy · ' +
             dollars(item.price) +
             '</strong></button>',
         )
         .join('') +
       '</div>'
     : ''
 }
 `
     : `
 <p>${tow ? warning || 'Tow this car to the service bay. Repairs cost extra. You can also get out and take another car.' : 'Stop in the striped bay by the gold wrench to repair or respray this car. Press R or tap the wrench again when you arrive.'}</p>
 ${tow ? action('tow', 'Tow to bay · ' + dollars(Math.min(75, game.money)), canTow, true) : action('route', game.findBay ? 'Cancel service route' : 'Show route · ' + meters + ' m', true, true)}
 `
 }
 ${garageButton(game)}
 ${action('salvage', 'Salvage · ' + (quote(game) ? 'Offer ' + dollars(quote(game).pay) : collected(game.salvage) + '/8 models'), true)}
 ${bay && game.findBay ? action('route', 'Cancel service route', true) : ''}
 `
 }
 `
  function preview() {
    const canvas = panel.querySelector('canvas'),
      g = canvas.getContext('2d')
    const body = bodyFor(sprites, { ...p, finish: selected })
    g.resetTransform()
    g.clearRect(0, 0, 440, 300)
    g.translate(220, 150)
    g.rotate(1.16)
    g.drawImage(body.canvas, -195, -290, 390, 580)
    if (bay) {
      for (const swatch of panel.querySelectorAll('[data-tone]'))
        swatch.setAttribute(
          'aria-pressed',
          String(Number(swatch.dataset.tone) === selected),
        )
      panel.querySelector('#finishName').textContent = finishes[selected][0]
      if (!escape)
        panel.querySelector('[data-service="paint"]').disabled =
          !ready || selected === (p.finish || 0) || game.money < paint
    }
  }
  panel.onclick = (e) => {
    const target = e.target.closest('button')
    if (!target) return
    if (target.dataset.tone != null) {
      selected = Number(target.dataset.tone)
      preview()
      return
    }
    const op = target.dataset.service
    if (op === 'garage') return lot()
    if (op === 'salvage') return salvage()
    if (op === 'close') return close()
    if (target.dataset.power && service(game, 'power', target.dataset.power)) {
      save(game.money)
      return close()
    }
    if (service(game, op, selected)) {
      if (op !== 'route') {
        save(game.money)
        if (op === 'escape') return close()
        return openShop(game, sprites, resume, save)
      }
      close()
    }
  }
  panel.scrollTop = 0
  preview()
  if (!panel.open) panel.showModal()
}
