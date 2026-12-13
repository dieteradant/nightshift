import { crews, jobTerms } from './dispatch.js'
import {
  phones,
  unlockedPhone,
  linesOpen,
  firstFinale,
  phoneJob,
} from './phones.js'
import { attitudes, goodwill, offend } from './reputation.js'
import './phones.css'

const panel = document.getElementById('phones')
const money = (v) => '$' + v.toLocaleString('en-US')
const icon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4L7 2L11 8L8 11Q10 14 13 16L16 13L22 17L20 21Q14 23 7 16Q1 10 3 4Z"/></svg>'

function offerInfo(file, job, side) {
  const o = phoneJob(job.phone, side)
  const best = file.endings[o.ending]
  return {
    ...job.offers[side],
    best,
    ...jobTerms(o, best),
    rival: o.rival,
  }
}
function records(file, job) {
  return job.offers
    .map((_, side) => {
      const o = offerInfo(file, job, side)
      return `<span><b style="color:${crews[o.team].color}">${crews[o.team].name}</b> · ${money(o.reward)}${o.best ? ' · ' + (o.best / 100).toFixed(2) + 's' : ''}</span>`
    })
    .join('')
}

export function openPhones(game, file, job, done, finales = false) {
  const crew = job && crews[job.team]
  const choices = job
    ? [job]
    : finales
      ? phones.slice(firstFinale)
      : phones.slice(0, firstFinale)
  const count = (finales ? file.endings : file.phones).filter(Boolean).length
  const tabs = job
    ? ''
    : `<div class="phone-tabs"><button data-page="jobs" aria-pressed="${!finales}">Street jobs</button><button data-page="finales" aria-pressed="${finales}">Crossed Lines</button></div>`
  const open = linesOpen(game)
  panel.style.setProperty('--tone', crew?.color || '#69ffda')
  const intro = job
    ? job.brief
    : open
      ? finales
        ? 'Finish both jobs for a crew to unlock its third call. Each ending has its own payout and best time.'
        : 'Visit a phone, then press F or tap Answer phone. Finish a crew’s first job to open its second line.'
      : 'Travel is unavailable during a job, pursuit, encounter or transit. Try again when you’re back on the street.'
  panel.innerHTML =
    `<header><div><small>${job ? crew.name + ' / ' + job.caller : 'City directory • ' + count + ' of 6 ' + (finales ? 'endings' : 'jobs')}</small><h2 id="phone-title">${job ? job.name : 'Street phones'}</h2></div><button data-close aria-label="Close">×</button></header>${tabs}<p>${intro}</p>` +
    choices
      .map((q) => {
        const c = crews[q.team],
          best = file.phones[q.phone],
          ready = unlockedPhone(file, q.phone)
        const info = q.offers
          ? ready
            ? q.seconds + 's · Two offers'
            : 'Finish ' +
              phones[q.team * 2 + (file.phones[q.team * 2] ? 1 : 0)].name
          : ready
            ? `${q.seconds}s · ${money(jobTerms(q, best).reward)}${best ? ' · Best ' + (best / 100).toFixed(2) + 's' : ''}`
            : 'Finish ' + phones[q.phone - 1].name
        return `<article style="--line:${c.color}"><i>${icon}</i><div><small>${job ? c.name : q.area}</small><strong>${job ? q.area : q.name}</strong><span>${info}</span>${q.offers ? records(file, q) : ''}</div><button data-phone="${q.phone}" ${!ready || !open ? 'disabled' : ''}>${!ready ? 'Locked' : job ? 'Accept' : 'Visit'}</button></article>`
      })
      .join('') +
    (job ? '<button data-close class="hang">Hang up</button>' : '')
  function close(q) {
    panel.oncancel = panel.onclick = panel.onkeydown = null
    panel.close()
    done(q)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyP' && !e.repeat && !e.metaKey && !e.ctrlKey) {
      e.stopPropagation()
      close()
    }
  }
  panel.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled) return
    if (button.dataset.page)
      return openPhones(
        game,
        file,
        null,
        done,
        button.dataset.page === 'finales',
      )
    close(phones[Number(button.dataset.phone)])
  }
  if (!panel.open) panel.showModal()
  panel
    .querySelector('button[data-phone]:enabled')
    ?.focus({ preventScroll: true })
  panel.scrollTop = 0
}

function terms(file, job, side) {
  const offer = offerInfo(file, job, side)
  const crew = crews[offer.team],
    rival = crews[offer.rival]
  const next = { trust: file.trust.slice(), grudges: file.grudges.slice() }
  const gain = goodwill(next, offer.team, offer.trust)
  const loss = offend(next, offer.rival)
  const stance = loss ? '−1 trust' : attitudes[next.grudges[offer.rival]]
  return `<button data-deal="${side}" style="--line:${crew.color}">
 <span class="offer-crew"><svg viewBox="0 0 32 26" aria-hidden="true"><path d="${crew.mark}"/></svg>${crew.name}<kbd>${side ? 'X' : 'Z'}</kbd></span>
 <strong>${offer.title}</strong>
 <span class="offer-brief">${offer.brief}</span>
 <span class="offer-pay">${money(offer.reward)}<small>${offer.best ? 'Replay' : 'First win'}</small></span>
 <span class="offer-cost">${crew.name} ${gain ? '+' + gain + ' trust' : 'at max trust'}<br>${rival.name} ${stance}</span>
 </button>`
}
export function openOffers(run, file, done, save) {
  const dialog = document.getElementById('offers')
  const { job } = run
  dialog.innerHTML = `<div class="offer-line"><i>${icon}</i>Crossed Lines <span>Paused · ${Math.ceil(job.seconds - run.time)}s left</span></div>
 <h2 id="offer-title">${job.name}</h2><p>${job.question}</p>
 <div class="offer-pair" role="group" aria-label="Choose who gets the delivery">${terms(file, job, 0)}${terms(file, job, 1)}</div>
 <button class="offer-menu">Job menu · J</button>`
  function close(deal) {
    dialog.onclick = dialog.oncancel = dialog.onkeydown = null
    dialog.close()
    done(deal)
  }
  dialog.onclick = (e) => {
    const button = e.target.closest('button')
    if (button)
      close(button.dataset.deal == null ? null : Number(button.dataset.deal))
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    close(null)
  }
  dialog.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    e.stopPropagation()
    if (e.repeat) return
    if (e.code === 'KeyK') {
      dialog.onclick = dialog.oncancel = dialog.onkeydown = null
      dialog.close()
      return save()
    }
    if (e.code === 'KeyZ' || e.code === 'KeyX' || e.code === 'KeyJ') {
      e.preventDefault()
      close(e.code === 'KeyJ' ? null : e.code === 'KeyZ' ? 0 : 1)
    }
  }
  dialog.showModal()
}
