import { jumpBoard, canVisit } from './jump-view.js'
import { jumps } from './jumps.js'
import './reels.css'
import { cuts, reels, unlocked } from './reels.js'
import { linesOpen } from './phones.js'
const panel = document.getElementById('reels')
const dollars = (n) => '$' + n.toLocaleString('en-US')
const time = (n) => (n / 100).toFixed(2) + ' s'
const icon =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"/><circle cx="16" cy="16" r="2"/><circle cx="16" cy="7" r="3"/><circle cx="7" cy="16" r="3"/><circle cx="16" cy="25" r="3"/><circle cx="25" cy="16" r="3"/></svg>'
export const studio = {
  color: '#ffd57a',
  mark: 'M1 6h30v20H1z M4 8v3h3V8z M11 8v3h3V8z M18 8v3h3V8z M25 8v3h3V8z M4 21v3h3v-3z M11 21v3h3v-3z M18 21v3h3v-3z M25 21v3h3v-3z M12 12v8l9-4z',
}
let tab = 0
export function openReels(g, done) {
  const album = g.album,
    found = (q) => album.found.includes(q.key)
  const count = (j) => j.reels.filter(found).length
  const free = linesOpen(g) && !g.fight
  function show() {
    const job = cuts[tab],
      best = album.best[tab],
      ready = unlocked(album, tab)
    const ride = job.start.boat ? 'Boat' : job.start.foot ? 'Foot' : 'Car'
    panel.innerHTML = `
 <div class="reel-top"><div>${icon}<span>Archive</span><button data-jumps>Stunt jumps ↗</button></div><button data-close aria-label="Close album">×</button></div>
 <div class="reel-title"><h2 id="reel-title">Lost reels</h2><strong>${album.found.length} <span>/ 24</span></strong></div>
 <p>${free ? 'Scout a location, then follow the clue. Collect six gold reels in a district to unlock its ghost trial.' : 'Finish your current activity or lose the police to travel and start trials.'}</p>
 <div class="reel-tabs">${cuts.map((j, i) => `<button data-tab="${i}" aria-pressed="${tab === i}">${j.area}<span>${count(j)}/6</span></button>`).join('')}</div>
 <div class="reel-list">${job.reels.map((q, i) => `<div class="${found(q) ? 'developed' : ''}"><b>${found(q) ? '✓' : String(tab * 6 + i + 1).padStart(2, '0')}</b><div><strong>${q.name}</strong><span>${found(q) ? 'Collected' : q.hint}</span></div>${found(q) ? icon : `<button data-scout="${q.key}" ${free ? '' : 'disabled'}>Scout</button>`}</div>`).join('')}</div>
 <div class="reel-ticket"><div><small>${ride} · Ghost trial · ${job.seconds} s</small><strong>${job.name}</strong><span>${best ? 'Best ' + time(best.elapsed) + ' · ' : ''}${dollars(best ? job.pay / 2 : job.pay)}${ready ? '' : ' · ' + (6 - count(job)) + ' reels left'}</span></div><button data-trial="${tab}" ${ready && free ? '' : 'disabled'}>${ready ? (best ? 'Race ghost' : 'Start trial') : 'Locked'}</button></div>
 ${ready ? `<p class="reel-brief">${job.brief}</p>` : ''}`
  }
  function close(choice) {
    panel.oncancel = panel.onclick = panel.onkeydown = null
    panel.close()
    done(choice)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyV' && !e.repeat && !e.metaKey && !e.ctrlKey) {
      e.stopPropagation()
      close()
    }
  }
  panel.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    const { tab: id, trial, scout } = b.dataset
    if (b.hasAttribute('data-jumps') || b.hasAttribute('data-reels')) {
      const board = b.hasAttribute('data-jumps')
      if (board) panel.innerHTML = jumpBoard(g, free)
      else show()
      panel.scrollTop = 0
      panel
        .querySelector(board ? '[data-reels]' : '[data-jumps]')
        .focus({ preventScroll: true })
    } else if (b.dataset.jump != null && canVisit(g, free))
      close(jumps[b.dataset.jump])
    else if (id != null) {
      tab = Number(id)
      show()
      panel.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
    } else if (trial != null && free && unlocked(album, tab))
      close({ trial: tab })
    else if (scout && free) close(reels.find((q) => q.key === scout))
    else close()
  }
  show()
  panel.showModal()
  panel.scrollTop = 0
}
export function trialSummary(r) {
  const { job, result, ghost } = r
  const title = !result
    ? job.name
    : !result.success
      ? 'Try again'
      : result.record
        ? 'New best'
        : 'Finish'
  const delta = result?.success && ghost ? result.elapsed - ghost.elapsed : null
  const lead =
    delta == null
      ? ''
      : delta === 0
        ? ' · Tied'
        : ' · ' + time(Math.abs(delta)) + (delta < 0 ? ' faster' : ' slower')
  return `<div class="receipt" style="--ink:#ffd57a"><small>Lost reels &nbsp; / &nbsp; ${job.area}</small><h2>${title}</h2>
 ${
   !result
     ? `<p>${job.brief}</p><small>${job.steps[r.step].label} · ${Math.ceil(job.seconds - r.time)} s left</small>
 <button class="go" data-act="resume">Resume</button><button data-act="files">Saved shifts · K</button>`
     : result.success
       ? `<strong class="payout">+${dollars(result.reward)}</strong><p>${time(result.elapsed)}${lead}</p><small>${result.record ? 'Ghost saved · Race it on your next run' : 'Best ghost · ' + time(ghost.elapsed)}</small>`
       : `<p>${result.reason}</p>`
 }
 <button data-act="cut" class="${result ? 'go' : ''}">${result?.success ? 'Race ghost' : 'Restart trial'}</button>
 <button data-act="leave">${result ? 'Return to shift' : 'Abandon & return'}</button></div>`
}
export function trialHUD(r, write) {
  if (!r?.trace) return
  const d = r.delta
  const comparison =
    d && r.time - d.time < 2.8
      ? d.delta === 0
        ? 'Even'
        : (d.delta < 0 ? '−' : '+') + time(Math.abs(d.delta))
      : r.ghost
        ? 'Best ' + time(r.ghost.elapsed)
        : 'Set a time'
  write(
    'run',
    Math.ceil(r.job.seconds - r.time) +
      ' s · ' +
      (r.step + 1) +
      '/' +
      r.job.steps.length +
      ' · ' +
      comparison,
  )
}
