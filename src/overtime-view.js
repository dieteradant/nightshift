import {
  chips,
  stages,
  arcade,
  readyStage,
  chainWindow,
  collected,
} from './overtime.js'
import { timeLeft } from './lights.js'
import { specs } from './models.js'
import './overtime.css'

const fmt = (n) => n.toLocaleString('en-US')
function preview(job) {
  const start = job.start,
    end = job.steps[1],
    all = [start, ...job.chips, end]
  const xs = all.map((p) => p.x),
    ys = all.map((p) => p.y)
  const left = Math.min(...xs),
    top = Math.min(...ys)
  const w = Math.max(...xs) - left,
    h = Math.max(...ys) - top
  const scale = Math.min(182 / w, 84 / h)
  const x = (q) => 104 + scale * (q.x - left - w / 2),
    y = (q) => 52 + scale * (q.y - top - h / 2)
  const path = [start, ...job.chips.slice(0, job.line), end]
    .map((q) => x(q) + ',' + y(q))
    .join(' ')
  return `<svg viewBox="0 0 208 104" aria-hidden="true">
 <polyline points="${path}" fill="none" stroke="#71839e" stroke-width="2.5" stroke-linejoin="round"/>
 ${job.chips.map((q) => `<circle cx="${x(q)}" cy="${y(q)}" r="3.3" stroke="#06101f" fill="${chips[q.type].color}"/>`).join('')}
 <circle cx="${x(start)}" cy="${y(start)}" r="4" fill="white"/>
 <path transform="translate(${x(end)} ${y(end)})" fill="#ffcd63" d="M-1 6v-14h11l-2 4 2 4h-9v6Z"/>
 </svg>`
}
export function arcadeBoard(file, busy) {
  const count = file.arcade.filter(Boolean).length
  return `<div class="ot-head"><div><small>Arcade · Score attack</small><h2>Overtime</h2></div>
 <div><small>${count === stages.length ? 'Series complete' : 'Stages cleared'}</small><b>${count} / ${stages.length}</b></div></div>
 <div class="ot-rules"><b>◆ 100 points</b><b>◆ 250 at 45+ mph</b><b>◆ +5s & nitro</b></div>
 <div class="ot-stages">${stages
   .map((j, i) => {
     const best = file.arcade[i],
       open = readyStage(file, i)
     return `<div class="ot-stage" style="--tone:${['#58ffda', '#ffcb63', '#c4a0ff'][i]}">
 <small>0${i + 1} &nbsp; / &nbsp; ${j.area}</small><h3>${j.name}</h3>
 ${preview(j)}
 <div class="ot-values"><strong>${fmt(j.quota)} pts</strong><span>${j.seconds}s · ${specs(j).name}</span></div>
 <p>${j.brief}</p>
 <small>${best ? 'Best · ' + fmt(best) + ' pts' : 'First win · $' + fmt(j.pay)}</small>
 <button data-act="stage${i}" class="${open && !busy ? 'go' : ''}" ${open && !busy ? '' : 'disabled'}>${!open ? 'Clear stage 0' + i : busy ? 'Unavailable' : best ? 'Replay →' : 'Start stage →'}</button>
 </div>`
   })
   .join('')}</div>
 <p>${busy ? 'Finish your current activity or lose the police to start.' : 'Collect chips in any order. Pass close to traffic at 35+ mph, drift or use the jump kit (X). Score again within four seconds to build up to ×5. Hit the target, then cross the flag before time runs out.'}</p>`
}
export function arcadeSummary(r, file) {
  const { job, overtime: s, result } = r
  const next = job.stage + 1
  const more = !!stages[next]
  return `<div class="receipt ot-result"><small>Overtime · ${job.name}</small>
 <h2>${result ? (result.success ? (more ? 'Stage clear' : 'Series clear') : result.reason) : 'Paused'}</h2>
 <strong class="payout">${fmt(s.score)} pts</strong>
 <p>${s.passes} clean passes · ${s.stunts} stunts · Peak ×${s.peak}</p>
 ${
   result?.success
     ? `<p>+$${fmt(result.reward)} · Includes $${fmt(result.extra)} for extra points</p>
 <small>${result.record ? 'New best' : 'Best · ' + fmt(file.arcade[job.stage]) + ' pts'}${result.first && more ? ' · ' + stages[next].name + ' unlocked' : ''}</small>
 ${more ? `<button class="go" data-act="stage${next}">Next stage →</button>` : ''}`
     : result
       ? ''
       : `<p>${job.brief}</p><p>Score ${fmt(job.quota)} pts and cross the flag. Hard hits break the chain. Use Z to change the guide.</p>
 <small>${Math.ceil(timeLeft(r))}s left · ${r.step ? 'Finish open' : 'Collect chips'}</small>
 <button class="go" data-act="resume">Resume</button><button data-act="files">Saved shifts · K</button>`
 }
 <button data-act="stage${job.stage}" class="${result && !result.success ? 'go' : ''}">Retry stage</button>
 ${result ? '<button data-act="arcadeBrowse">All stages</button>' : ''}
 <button data-act="leave">${result ? 'Return to shift' : 'Abandon & return'}</button></div>`
}
const panel = document.getElementById('overtime')
export function arcadeHUD(r, write) {
  panel.hidden = !r?.overtime
  if (panel.hidden) return
  const { job, overtime: s } = r
  write('run', 'Overtime • ' + Math.max(0, Math.ceil(timeLeft(r))) + 's')
  if (!r.started) write('task', 'Accelerate to start')
  write('otScore', fmt(s.score) + ' / ' + fmt(job.quota))
  write('otCombo', '×' + (s.combo || 1))
  write(
    'otGuide',
    r.step
      ? 'Finish open'
      : collected(s, s.guide)
        ? 'No chips left'
        : 'Guide · Z',
  )
  panel.disabled = !!r.step || collected(s, s.guide)
  panel.style.setProperty('--tone', r.step ? '#59ffda' : arcade.color)
  panel.style.setProperty('--progress', Math.min(1, s.score / job.quota))
  panel.style.setProperty('--timer', s.remaining / chainWindow)
}
