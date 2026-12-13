import {
  chapters,
  readyChapter,
  districtWins,
  lightTarget,
  pace,
  timeLeft,
} from './lights.js'
import { districts } from './turf.js'
import { crews } from './dispatch.js'
import './lights.css'

const money = (n) => '$' + n.toLocaleString('en-US')
const time = (n) => (n / 100).toFixed(2) + 's'
const seal = (id) =>
  `<svg aria-hidden="true" viewBox="0 0 32 26"><path fill="${crews[id].color}" d="${crews[id].mark}"/></svg>`

function skyline(count) {
  const buildings = [
    22, 14, 32, 25, 48, 38, 21, 30, 58, 77, 39, 14, 27, 19, 35, 52, 31, 42, 18,
    29, 60, 37, 44, 74, 46, 16, 30, 21, 49, 26,
  ]
  return `<svg viewBox="0 0 450 90" aria-hidden="true" class="nightline"><defs><pattern id="win" x="0" y="0" width="5" height="7" patternUnits="userSpaceOnUse"><rect width="2.4" height="4" fill="#060d1a"/></pattern></defs>${buildings
    .map((h, i) => {
      const x = 15 * i,
        y = 90 - h
      return `<g fill="${i < count * 10 ? crews[Math.floor(i / 10)].color : '#30465e'}"><path d="M${x} 90v-${h}h5v-6h4v6h5v${h}Z"/><rect x="${x}" y="${y}" width="14" height="${h}" fill="url(#win)"/></g>`
    })
    .join('')}</svg>`
}
export function lightsBoard(file, busy) {
  const count = file.lights.filter(Boolean).length
  return `<div class="city-story"><div class="nighthead">${skyline(count)}<div><small>${count === 3 ? 'All chapters complete' : count + ' of 3 chapters'}</small><h2>City Lights</h2></div></div>
 <p>Win a phone job, race or bout in each district. Clear the chapters in order to earn permanent starting bonuses. Choose a district below to enter its bout.</p>
 <div class="nightcards">${chapters
   .map((j, i) => {
     const best = file.lights[i],
       open = readyChapter(file, i)
     return `<article style="--team:${crews[i].color}"><div>${seal(i)}<small>0${i + 1} / ${j.area}</small></div>
 <h3>${j.name}</h3>
 <strong>${money(best ? j.pay / 2 : j.pay)} · ${best ? 'Best ' + time(best) : 'First win'}</strong>
 <p>${j.brief}</p>
 <div class="stamps">${[i * 2, i * 2 + 1]
   .map((id) => {
     const wins = districtWins(file, id)
     return `<button data-act="district${id}" title="${wins.join(', ') || 'Open street bouts'}">${districts[id].name}<b>${wins.length ? '✓' : '→'}</b></button>`
   })
   .join('')}</div>
 <small>${best ? '✓ ' : ''}Start with ${j.perk}</small>
 <button class="go" data-act="chapter${i}" ${busy || !open ? 'disabled' : ''}>${busy ? 'Finish your ride first' : open ? (best ? 'Replay →' : 'Start chapter →') : i && !file.lights[i - 1] ? 'Finish ' + chapters[i - 1].name : 'Win both districts'}</button>
 </article>`
   })
   .join('')}</div></div>`
}
export function lightsSummary(r) {
  const { job: j, result: end } = r
  const id = j.chapter,
    last = id === 2
  const title = !end
    ? 'Chapter paused'
    : !end.success
      ? 'Try again'
      : last
        ? 'City Lights complete'
        : 'Chapter complete'
  return `<div class="receipt lights-receipt" style="--ink:${crews[id].color}">
 ${end?.success ? skyline(id + 1) : ''}
 <small>City Lights / 0${id + 1} · ${j.name}</small>
 <h2>${title}</h2>
 ${
   !end
     ? `<p>${j.brief}</p><small>${Math.ceil(timeLeft(r))}s · ${lightTarget(r).label}</small>
 <button data-act="resume" class="go">Resume</button><button data-act="files">Saved shifts · K</button>`
     : end.success
       ? `<strong class="payout">+${money(end.reward)}</strong>
 <p>${time(end.elapsed)}${end.record ? ' · Personal best' : ''} · ${crews[id].name} +${end.gain} trust</p>
 <p>${j.ending}</p><small>New shifts · ${j.perk}</small>`
       : `<p>${end.reason}</p>`
 }
 ${end ? '<button data-act="lightsBrowse" class="' + (end.success ? 'go' : '') + '">View chapters →</button>' : ''}
 <button data-act="chapter${id}" class="${end && !end.success ? 'go' : ''}">Retry chapter</button>
 <button data-act="leave">${end ? 'Return to shift' : 'Abandon & return'}</button></div>`
}

const panel = document.getElementById('lightPanel')
export function lightsHUD(g, write) {
  const r = g.contract
  switchGrid(r)
  panel.hidden = !r?.lights
  if (panel.hidden) return
  const id = r.job.chapter,
    s = r.lights,
    q = lightTarget(r)
  let label,
    value,
    fill,
    color = crews[id].color
  panel.disabled = id !== 1 || r.step >= 5
  if (id === 0) {
    label = 'Battery · 40+ mph'
    value = Math.ceil((100 * s.charge) / 6) + '%'
    fill = s.charge / 6
    if (fill < 0.4) color = '#ff627d'
  } else if (id === 1) {
    label = r.step >= 5 ? 'Switches lit' : 'Next switch · X'
    value = r.step + '/6'
    fill = r.step / 6
  } else {
    const hint = pace(g.p, q)
    label = hint + ' · ' + (s.misses ? 'Last chance' : '1 miss left')
    value = Math.round(g.p.speed / 4) + ' mph'
    fill = Math.min(1, g.p.speed / 4 / (q.high || q.low))
    color = hint === 'On pace' ? '#58ffda' : '#ffb561'
  }
  panel.style.setProperty('--tone', color)
  panel.style.setProperty('--fill', fill)
  write('lightLabel', r.started ? label : 'Accelerate to start')
  write('lightValue', value)
}

export function chapterLink(file, r) {
  const district = r.job.phone ?? r.job.turf ?? r.job.bout
  if (!districts[district] || !r.result?.success) return ''
  const id = Math.floor(district / 2)
  if (file.lights[id]) return ''
  const progress = readyChapter(file, id)
    ? chapters[id].name + ' ready'
    : districts[district].name + ' ✓'
  return `<button class="city-link" data-act="lightsBrowse">City Lights · ${progress} →</button>`
}

const grid = document.getElementById('switchGrid')
// Spatial order on the street grid, north up. The top row is West 51st.
grid.innerHTML = [2, 3, 4, 1, 0, 5]
  .map(
    (i) =>
      `<button data-light="${i}" aria-label="Guide to ${chapters[1].steps[i].label}">${i + 1}</button>`,
  )
  .join('')
function switchGrid(r) {
  grid.hidden = r?.job.chapter !== 1 || r.step === 6
  if (grid.hidden) return
  const { on, target } = r.lights
  if (grid.dataset.state === on + '-' + target) return
  grid.dataset.state = on + '-' + target
  for (const button of grid.children) {
    const i = Number(button.dataset.light)
    button.disabled = !!(on & (1 << i))
    button.textContent = button.disabled ? '✓' : i + 1
    button.setAttribute('aria-pressed', String(i === target))
  }
}
