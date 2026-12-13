import { attitudes } from './reputation.js'
import { crews } from './dispatch.js'
import {
  districts,
  eligible,
  fee,
  leadMeters,
  pitStatus,
  localDistrict,
} from './turf.js'
import { visible } from './island.js'
import './turf.css'

const cash = (n) => '$' + n.toLocaleString('en-US')
const icon = (id) =>
  `<svg viewBox="0 0 32 26" aria-hidden="true"><path fill="${crews[id].color}" d="${crews[id].mark}"/></svg>`
const time = (t) => (t / 100).toFixed(2) + 's'
const count = (f, i) => f.turf.owners.filter((id) => id === i).length

// A small plan of the actual course, including cross streets for context.
function preview(d, color) {
  const xs = d.path.map((p) => p.x),
    ys = d.path.map((p) => p.y)
  const left = Math.min(...xs),
    top = Math.min(...ys)
  const w = Math.max(...xs) - left,
    h = Math.max(...ys) - top
  const scale = Math.min(325 / w, 137 / h)
  const center = {
    x: left + w / 2,
    y: top + h / 2,
    w: 440 / scale,
    h: 210 / scale,
  }
  const pos = (x, y) =>
    (206 + scale * (x - center.x)).toFixed(1) +
    ' ' +
    (94 + scale * (y - center.y)).toFixed(1)
  const point = (p) => pos(p.x, p.y)
  let map = ''
  if (!d.trust) {
    for (let x = 0; x <= 4800; x += 1200) map += 'M' + pos(x, -24000) + 'V195'
    for (let y = -23800; y < 7900; y += 700)
      map += 'M0 ' + pos(0, y).split(' ')[1] + 'H420'
  } else
    for (const r of visible(center, 'roads'))
      map += 'M' + pos(r.x, r.y) + 'L' + pos(r.u, r.v)
  return `<svg class="turf-plan" viewBox="0 0 412 190" role="img" aria-label="${d.name} course from white dot to checkered flag">
 <path stroke="#283d50" stroke-width="4" fill="none" d="${map}"/>
 <path stroke="${color}" stroke-width="4" fill="none" stroke-linejoin="round" d="M${d.line.map(point).join('L')}"/>
 ${d.steps
   .slice(0, -1)
   .map(
     (s) =>
       `<circle transform="translate(${point(s)})" r="4" fill="#101e2c" stroke="${color}" stroke-width="2"/>`,
   )
   .join('')}
 <circle transform="translate(${point(d.start)})" r="7" stroke="#101822" fill="white" stroke-width="3"/>
 <g transform="translate(${point(d.steps.at(-1))})"><path d="M0 2V-20H18V-8H0" stroke="#fff" stroke-width="2" fill="#fff"/><path fill="#091524" d="M0-20h6v6H0ZM12-20h6v6h-6ZM6-14h6v6H6Z"/></g></svg>`
}
export function turfBoard(file, id, locked, visitable) {
  const d = districts[id],
    owner = file.turf.owners[id],
    c = crews[owner]
  const best = file.turf.records[id]
  const other = [0, 1, 2].filter((n) => n !== owner)
  return `<div class="turf-tally">${crews.map((crew, i) => `<span style="--team:${crew.color}">${icon(i)} ${crew.name} <strong>${count(file, i)}/6</strong>${file.turf.crowns[i] ? ' ★' : ''}</span>`).join('')}</div>
 <div class="turf-body" style="--team:${c.color}">
 <div class="districts">${districts
   .map((district, i) => {
     const n = file.turf.owners[i]
     return `<button data-act="zone${i}" aria-pressed="${id === i}" style="--team:${crews[n].color}">${icon(n)}<span><b>${district.name}</b><small>${crews[n].name}</small></span><strong>${file.turf.records[i] ? '✓' : cash(fee(file, i))}</strong></button>`
   })
   .join('')}</div>
 <div class="race-detail">
 <div class="course-info"><div><small>${c.name} ${file.grudges[owner] ? '· ' + attitudes[file.grudges[owner]] : 'holds'}</small><h2>${d.name}</h2></div><b>${cash(fee(file, id))}</b></div>
 <div class="course-map">${preview(d, c.color)}<span>${Math.round(d.length / 9)} m · ${d.steps.length} gates</span><strong>${best ? 'Best ' + time(best) : 'No record'}</strong></div>
 <p>${locked ? 'Finish your ride and lose the police to challenge a crew.' : 'Beat the local driver to take control. Choose a crew to race for.'}</p>
 <div class="backers">${other.map((n) => `<button data-act="race${n}" style="--team:${crews[n].color}" ${!locked && eligible(file, id, n) ? '' : 'disabled'}>${icon(n)}<span><b>${crews[n].name}</b><small>${file.trust[n] < d.trust ? 'Needs ' + d.trust + ' trust' : file.trust[n] + '/6 trust · Race →'}</small></span></button>`).join('')}</div>
 <button data-act="visitPit" ${visitable ? '' : 'disabled'}>Visit ${c.name} pit stop →</button>
 </div></div>
 <p class="turf-note">First win +2 trust. Repeat wins earn +1 and half pay. The losing crew loses 1 trust. Take all six districts for one crew to earn a $3,000 bonus. At 2 trust, get free pit service or press Q on foot in friendly territory to recruit a partner. At 4 trust, walk in for a crew car.</p>`
}
export function raceSummary(g, file) {
  const { job, result: r, time: elapsed } = g.contract
  const team = crews[job.team]
  const title = !r ? 'Race paused' : r.success ? 'District won' : 'Race lost'
  return `<div class="receipt race-receipt" style="--ink:${team.color}">${icon(job.team)}<small>${team.name} / ${job.name}</small><h2>${title}</h2>
 ${
   !r
     ? `<p>${job.brief}</p><small>${elapsed.toFixed(1)}s · ${g.phase}</small>`
     : r.success
       ? `<strong class="payout">+${cash(r.reward)}</strong>
 <p>${time(r.elapsed)}${r.record ? ' · Personal best' : ''} · ${count(file, job.team)}/6 districts</p>
 <p>${team.name} +${r.gain} trust &nbsp; · &nbsp; ${crews[r.rival].name} ${r.loss ? '−1 trust' : attitudes[file.grudges[r.rival]]}</p>
 ${r.crown ? '<p>City sweep ★ $3,000 bonus included</p>' : ''}`
       : `<p>${r.reason}</p>`
 }
 ${!r ? '<button class="go" data-act="resume">Resume race</button><button data-act="files">Saved shifts · K</button>' : !r.success ? `<button class="go" data-act="race${job.team}">Retry race</button>` : ''}
 <button data-act="turfBrowse" ${r?.success ? 'class="go"' : ''}>${r ? 'Districts' : 'Abandon & browse districts'}</button>
 <button data-act="leave">${r ? 'Return to shift' : 'Abandon & return'}</button></div>`
}
export function turfHUD(g, write) {
  const el = document.getElementById('turfBadge')
  const race = g.contract?.job.turf != null
  const id = race ? g.contract.job.turf : localDistrict(g.p)
  el.hidden =
    !race &&
    (id < 0 ||
      g.room ||
      g.contract ||
      g.taxi ||
      g.rescue ||
      g.boostRun ||
      g.getaway ||
      g.heat ||
      ([10, 14].includes(g.p.style) && !g.p.onFoot))
  if (el.hidden) return
  const owner = g.turf.owners[id],
    c = crews[owner]
  if (el.dataset.team !== c.name) {
    el.dataset.team = c.name
    el.style.setProperty('--team', c.color)
    document.getElementById('turfLogo').innerHTML = icon(owner)
  }
  let status = pitStatus(g)
  if (status === 'loan') status = 'Crew car available'
  if (status === 'repair') status = 'Servicing'
  if (race) {
    const n = leadMeters(g)
    status = !g.contract.started
      ? 'Accelerate to start'
      : n === 0
        ? 'Side by side'
        : Math.abs(n) + ' m ' + (n > 0 ? 'ahead' : 'behind')
    write(
      'run',
      (g.contract.started
        ? g.contract.time.toFixed(1) + 's'
        : districts[id].name) +
        '  ·  ' +
        (g.contract.step + 1) +
        '/' +
        g.contract.job.steps.length,
    )
    write('task', g.phase)
  }
  write('turfName', c.name)
  write(
    'turfInfo',
    status ||
      (g.grudges[owner]
        ? attitudes[g.grudges[owner]]
        : g.trust[owner] + '/6 trust'),
  )
}
