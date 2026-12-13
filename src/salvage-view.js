import { garageButton, privateGarage } from './lockup-view.js'
import { models, specs, stock, builds, collected } from './models.js'
import { scout, quote, pickup, warning, dismantle, claim } from './salvage.js'
import { constrain } from './game.js'
import { bodyFor } from './vehicles.js'
import './salvage.css'

const money = (v) => '$' + v.toLocaleString('en-US')
const carCanvas = (style) =>
  '<canvas data-car="' + style + '" width="216" height="320"></canvas>'
function drawCars(panel, sprites) {
  for (const canvas of panel.querySelectorAll('[data-car]')) {
    const sprite = sprites[Number(canvas.dataset.car)]
    const g = canvas.getContext('2d')
    g.translate(108, 160)
    g.scale(1.38, 1.38)
    g.drawImage(sprite.canvas, -108, -160)
  }
}

function press(canvas, car, done) {
  const g = canvas.getContext('2d')
  const start = performance.now()
  function animate(now) {
    if (!canvas.isConnected || !canvas.closest('dialog').open) return
    const t = Math.min(1, (now - start) / 1480)
    const k = Math.min(1, t * 1.6)
    const squeeze = k * k * (3 - 2 * k)
    const space = 159 - 119 * squeeze
    g.resetTransform()
    g.clearRect(0, 0, 800, 312)
    g.translate(400, 156)
    for (const d of [-1, 1]) {
      g.fillStyle = '#06101b'
      g.fillRect(-400, d * 101 - 12, 800, 24)
      g.fillStyle = '#37485c'
      g.fillRect(-400, d * 101 - 6, 800, 12)
      g.fillStyle = '#15273a'
      for (let i = -380; i <= 380; i += 40) g.fillRect(i, d * 101 - 6, 12, 12)
    }
    g.save()
    g.scale(Math.max(0.23, space / 150), 1 + squeeze * 0.28)
    g.rotate(-Math.PI / 2)
    g.drawImage(car, -162, -240, 324, 480)
    g.restore()
    for (const d of [-1, 1]) {
      g.save()
      g.scale(d, 1)
      g.translate(space + Math.max(0, t - 0.81) * 420, 0)
      for (const y of [-62, 26]) {
        const metal = g.createLinearGradient(0, y, 0, y + 36)
        ;['#304456', '#fff', '#7890a3', '#13212c'].forEach((col, i) =>
          metal.addColorStop(i / 3, col),
        )
        g.fillStyle = metal
        g.fillRect(22, y, 390, 36)
      }
      g.fillStyle = '#071525'
      g.fillRect(0, -95, 84, 190)
      g.fillStyle = '#93a4ae'
      g.fillRect(0, -95, 7, 190)
      g.fillStyle = '#ffbe53'
      for (let i = -90; i < 80; i += 30) {
        g.beginPath()
        g.moveTo(12, i)
        g.lineTo(72, i + 15)
        g.lineTo(72, i + 29)
        g.lineTo(12, i + 14)
        g.fill()
      }
      if (t > 0.31 && t < 0.84) {
        g.fillStyle = '#ffe199'
        for (let i = 0; i < 32; i++) {
          const f = (t * 4 + i * 0.31) % 1
          g.fillRect(
            -f * 93 * Math.sin(i),
            (i % 2 ? 1 : -1) * (65 + f * 124),
            4,
            7,
          )
        }
      }
      g.restore()
    }
    if (t < 1) requestAnimationFrame(animate)
    else done()
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) done()
  else requestAnimationFrame(animate)
}

export function salvageView(
  panel,
  g,
  sprites,
  save,
  close,
  back,
  receipt = '',
) {
  const car = g.p,
    n = collected(g.salvage),
    deal = quote(g),
    stop = warning(g)
  const count = n + ' / ' + stock.length
  const tip = car.onFoot
    ? (n === stock.length ? 'Collection complete. ' : '') +
      (stop ? stop + ' for custom builds. ' : '') +
      (g.scout == null
        ? 'Select a model to mark it in traffic. Take it to a striped bay for cash.'
        : 'Tracking ' + models[g.scout].name + ' · Select again to stop.')
    : car.space != null && models[car.style]?.price
      ? 'Free this space in Private garage before recycling the car.'
      : !deal
        ? 'Bring a street car. Loaners, custom builds and service vehicles stay with their drivers.'
        : stop || 'Recycling removes this car. You’ll leave the bay on foot.'
  panel.innerHTML = `
 <div class="shop-head"><div><small>Motor Works</small><h2>Salvage</h2></div>
 <strong>${money(g.money)}</strong>
 <button data-service="close" aria-label="Close workshop"><svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg></button></div>
 <div class="stock-head"><small>Street collection</small><b>${count}</b></div>
 <div class="stock-list">${stock.map((m, i) => `<button data-search="${i}" ${car.onFoot ? 'aria-pressed="' + (g.scout === i) + '"' : 'disabled'} class="${g.salvage[i] ? 'sold' : ''} ${!car.onFoot && i === car.style ? 'current' : ''}">${carCanvas(i)}<span>${m.name}</span>${g.salvage[i] ? '<b>✓</b>' : ''}</button>`).join('')}</div>
 ${receipt ? '<div class="paid-car" role="status">' + receipt + '</div>' : ''}
 ${deal ? `<div class="offer-line"><strong>${specs(car).name}</strong><span>Parts ${money(deal.base)}${deal.first ? ' &nbsp; +$200 new model' : ''}</span></div>` : ''}
 <p id="yard-tip">${tip}</p>
 ${deal && !stop ? `<button class="primary" data-service="recycle">Recycle ${specs(car).name} · +${money(deal.pay)}</button>` : ''}
 ${garageButton(g)}
 <div class="stock-head"><small>Custom builds</small><span>Pick up on foot</span></div>
 <div class="build-list">${builds
   .map((b) => {
     const m = models[b.style],
       locked = n < b.need
     const ready = !!pickup(g, b.style)
     return `<button style="--car:${b.color}" data-claim="${b.style}" ${ready ? '' : 'disabled'}>${carCanvas(b.style)}
 <span><b>${m.name}</b><br/>${b.perk}</span><strong>${locked ? b.need + (b.need === 1 ? ' model' : ' models') : g.lockup.cars.some((c) => c?.style === b.style) ? 'Private garage' : ready ? 'Drive →' : car.onFoot && !stop ? 'Bay busy' : 'Unlocked'}</strong></button>`
   })
   .join('')}</div>
 ${car.onFoot ? '' : '<button data-service="back">← Service & directions</button>'}`
  panel.scrollTop = 0
  drawCars(panel, sprites)
  panel.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    if (btn.dataset.search != null && scout(g, Number(btn.dataset.search))) {
      save(g.money)
      return close()
    }
    const op = btn.dataset.service
    if (op === 'garage')
      return privateGarage(panel, g, sprites, save, close, () =>
        salvageView(panel, g, sprites, save, close, back),
      )
    if (op === 'close') return close()
    if (op === 'back') return back()
    if (op === 'recycle') {
      const sprite = bodyFor(sprites, car).canvas
      const result = dismantle(g, constrain)
      if (!result) {
        panel.querySelector('#yard-tip').textContent =
          'No room outside the car. Move a little and try again.'
        return
      }
      save(g.money)
      const paid =
        '+' +
        money(result.pay) +
        ' · ' +
        (result.unlock
          ? models[result.unlock.style].name + ' unlocked'
          : specs(car).name + ' recycled')
      panel.innerHTML =
        '<div class="press"><small>Motor Works</small><h2>Recycling ' +
        specs(car).name +
        '</h2><canvas width="800" height="312"></canvas></div>'
      panel.onclick = null
      press(panel.querySelector('canvas'), sprite, () =>
        salvageView(panel, g, sprites, save, close, back, paid),
      )
    } else if (btn.dataset.claim && claim(g, Number(btn.dataset.claim))) {
      save(g.money)
      close()
    }
  }
  if (!panel.open) panel.showModal()
}
