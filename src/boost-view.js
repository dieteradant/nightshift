import { crews } from './dispatch.js'
import { bodyFor } from './vehicles.js'
import {
  raids,
  boostAllowed,
  payout,
  ownerOf,
  boostPay,
  crewStyle,
  destination,
  escapeTime,
  captureTime,
} from './boost.js'
import './boost.css'
const cash = (n) => '$' + n.toLocaleString('en-US')
function badge(crew) {
  return `<svg viewBox="0 0 32 26" aria-hidden="true"><path fill="${crew.color}" d="${crew.mark}"/></svg>`
}
export function boostOffers(g) {
  const cards = raids
    .map((job, i) => {
      const crew = crews[i],
        target = crews[ownerOf(i)]
      return `<button data-act="raid${i}" style="--buyer:${crew.color};--seller:${target.color}" ${boostAllowed(g) ? '' : 'disabled'}>
 <span class="raid-art"><canvas aria-hidden="true" width="160" height="244" data-fleet="${ownerOf(i)}"></canvas>
 <span>${badge(crew)} ${crew.name}</span><b>${job.name}</b></span>
 <span class="raid-info"><small>${job.area} · ${job.seconds} sec</small>
 <span>Take <b style="color:var(--seller)">${target.name}</b>’s car</span>
 <span>${g.trust[i]}/6 trust &nbsp; · &nbsp; ${g.sales[i]} sold</span>
 <strong>${cash(payout(job.base, g.trust[i]))} <span>Pickup →</span></strong></span></button>`
    })
    .join('')
  return `<div class="boost-list">${cards}</div>
 <p class="boost-help">${boostAllowed(g) ? 'Take the marked car with F or tap Boost car. Lose the tail, then stop in the buyer’s ring. Damage cuts the price. Police heat costs 25% and the chase continues on foot.' : 'Finish your ride and lose the police to start from a city street.'}</p>
 <p class="boost-help">A sale earns 1 trust with the buyer and costs 1 with the owner. Each point of buyer trust adds 10% to the price. Look for striped cars in traffic for more runs.</p>`
}
export function paintOffers(board, sprites) {
  for (const canvas of board.querySelectorAll('[data-fleet]')) {
    const crew = Number(canvas.dataset.fleet)
    const { canvas: image } = bodyFor(sprites, { crew, style: crewStyle[crew] })
    const g = canvas.getContext('2d')
    g.translate(80, 122)
    g.rotate(0.31)
    g.drawImage(image, -120, -178, 240, 356)
  }
}
export function boostSummary(game) {
  const r = game.boostRun,
    crew = crews[r.buyer],
    owner = crews[ownerOf(r.buyer)]
  return `<div class="receipt boost-receipt" style="--ink:${crew.color}">${badge(crew)}
 <small>${crew.name} &nbsp; / &nbsp; ${Math.ceil(r.seconds)} seconds</small><h2>${game.phase}</h2>
 <strong class="payout">${cash(boostPay(game))}</strong>
 <p>Bring ${owner.name}’s car to ${destination(r).name}. Stay clear of their drivers for three seconds. Stop in the ring for one second to sell.</p>
 <p>${game.heat ? 'Police heat cuts the price by 25%. They will chase you on foot after the sale.' : 'Damage lowers the price. Leaving the car ends the run.'}</p>
 <button data-act="resume" class="go">Resume run</button><button data-act="files">Saved shifts · K</button>
 <button data-act="abandon">Cancel boost run</button></div>`
}
export function boostHUD(g, write) {
  const el = document.getElementById('boostStatus'),
    r = g.boostRun
  el.hidden = !r
  const hud = document.getElementById('hud')
  hud.classList.toggle('boosting-car', !!r)
  if (!r) return
  const crew = crews[r.buyer],
    owner = crews[ownerOf(r.buyer)]
  hud.style.setProperty('--buyer', crew.color)
  if (el.dataset.crew !== crew.name) {
    el.dataset.crew = crew.name
    document.getElementById('boostLogo').innerHTML = badge(crew)
  }
  write(
    'run',
    crew.name +
      '  ·  ' +
      cash(boostPay(g)) +
      '  ·  ' +
      Math.ceil(r.seconds) +
      's',
  )
  write('task', g.phase)
  let text,
    progress,
    tone = crew.color
  if (!r.taken) {
    tone = owner.color
    text = owner.name + '  /  ' + raids[r.buyer].area
    progress = 0
  } else if (r.pinned) {
    tone = '#ff6177'
    text = 'Reclaim in ' + (captureTime - r.pinned).toFixed(1) + 's'
    progress = r.pinned / captureTime
  } else if (!r.escaped) {
    tone = owner.color
    text = r.clear
      ? 'Escaping  ·  ' + (escapeTime - r.clear).toFixed(1) + 's'
      : owner.name + ' in pursuit'
    progress = r.clear / escapeTime
  } else if (r.hold) {
    text = 'Handing over'
    progress = r.hold
  } else {
    text = g.heat ? 'Police heat  ·  −25%' : 'Clear  ·  Stop in the ring'
    progress = 1
  }
  write('boostLabel', text)
  el.style.setProperty('--tone', tone)
  document.getElementById('boostFill').style.transform =
    'scaleX(' + Math.min(1, progress) + ')'
}
