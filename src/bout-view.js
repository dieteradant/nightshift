import { canBack } from './clashes.js'
import { crews } from './dispatch.js'
import { districts } from './turf.js'
import { bouts, boutPay, styles } from './bouts.js'
import { attitudes } from './reputation.js'
import './bouts.css'
const cash = (n) => '$' + n.toLocaleString('en-US')
const time = (n) => (n / 100).toFixed(2) + 's'
const badge = (crew) =>
  `<svg viewBox="0 0 32 26" aria-hidden="true"><path fill="${crew.color}" d="${crew.mark}"/></svg>`
export function mood(file, i) {
  return file.grudges[i] ? attitudes[file.grudges[i]] : file.trust[i] + '/6'
}
export function rivalryNotice(file, i) {
  const n = file.grudges[i]
  return n
    ? `<p class="warning">${crews[i].name} · ${attitudes[n]}. ${n === 1 ? 'One more loss and they’ll chase you.' : 'Watch for rival drivers and street fights in their districts.'} Win a bout there for a truce.</p>`
    : ''
}
export function boutMenu(file, id, locked) {
  const job = bouts[id],
    team = file.turf.owners[id],
    c = crews[team],
    best = file.bouts[id]
  return `<div class="turf-body bout-menu" style="--team:${c.color}">
 <div class="districts">${bouts
   .map((q, i) => {
     const t = crews[file.turf.owners[i]]
     return `<button data-act="zone${i}" aria-pressed="${i === id}" style="--team:${t.color}">${badge(t)}<span><b>${districts[i].name}</b><small>${q.waves.length} rounds · ${q.seconds}s</small></span><strong>${file.bouts[i] ? '✓' : cash(q.pay)}</strong></button>`
   })
   .join('')}</div>
 <div class="bout-detail"><div class="bout-card">
 <div aria-hidden="true" class="bout-seal">${badge(c)}</div>
 <small>${c.name} &nbsp; / &nbsp; ${file.trust[team] ? file.trust[team] + '/6 trust' : attitudes[file.grudges[team]]}</small>
 <h2>${job.name}</h2><strong>${cash(boutPay(file, id))}</strong> <b>${best ? 'Best ' + time(best) : 'First win · +1 trust'}</b></div>
 <div class="lineup">${job.waves.map((group, i) => `<div><small>Round 0${i + 1}</small><b>${group.map((s) => styles[s].name).join(' + ')}</b></div>`).join('')}</div>
 <p>Hold <b>Space</b> or <b>Punch</b> to attack. When a rival guards, wait for the gold opening to counter. Tap <b>Shift</b> or <b>Dodge</b> to evade. Pause between attacks to recover stamina.</p>
 ${file.grudges[team] ? `<p class="warning">Win to settle your rivalry with ${c.name}.</p>` : ''}
 <button data-act="bout" class="go" ${locked ? 'disabled' : ''}>${locked ? 'Finish your ride and escape the police' : 'Enter bout &nbsp; →'}</button>
 </div></div><p class="turf-note">${file.bouts.filter(Boolean).length}/6 venues won. Replays pay half. Return to your shift with your original health, car and cargo.</p>`
}
export function boutSummary(g, file) {
  const r = g.contract,
    { result, job } = r,
    c = crews[r.i / 3]
  return `<div class="receipt race-receipt" style="--ink:${c.color}">${badge(c)}
 <small>${c.name} · ${districts[job.bout].name}</small>
 <h2>${result ? (result.success ? 'Bout won' : 'Bout lost') : job.name}</h2>
 ${
   !result
     ? `<p>Round ${r.step + 1}/${job.waves.length} · ${Math.ceil(job.seconds - r.time)}s left</p><p>${job.brief} Wait for the gold opening to counter a guard.</p>
 <button class="go" data-act="resume">Resume bout</button><button data-act="files">Saved shifts · K</button>`
     : result.success
       ? `<strong class="payout">+${cash(result.reward)}</strong><p>${time(result.elapsed)} · ${result.record ? 'New best' : 'Best ' + time(file.bouts[job.bout])} · ${r.hits} hits taken</p>
 <p>${c.name} · ${result.truce ? 'Truce · ' : ''}${file.trust[r.i / 3]}/6 trust${result.gain ? ' (+1)' : ''}</p>`
       : `<p>${result.reason} · Round ${r.step + 1}</p><button class="go" data-act="bout">Retry bout</button>`
 }
 <button data-act="turfBrowse" ${result?.success ? 'class="go"' : ''}>${result ? 'Browse bouts' : 'Abandon & browse bouts'}</button>
 <button data-act="leave">${result ? 'Return to shift' : 'Abandon & return'}</button></div>`
}
const touch = matchMedia('(pointer: coarse)')
function clashHUD(g, write, hud) {
  const show = canBack(g)
  hud.classList.toggle('clashing', show)
  const choice = document.getElementById('crewChoice')
  choice.hidden = !show
  if (!show) return
  write('run', 'Crew clash · Pick a side')
  write('task', 'Win trust · Risk a grudge')
  g.clash.actors.forEach((o, i) => {
    const b = choice.children[i],
      c = crews[o.team]
    if (b.dataset.crew !== c.name) {
      b.dataset.crew = c.name
      b.style.setProperty('--team', c.color)
      b.querySelector('path').setAttribute('d', c.mark)
      b.querySelector('span').textContent = c.name
      b.setAttribute('aria-label', 'Back ' + c.name)
    }
    b.style.setProperty('--hp', (100 * o.health) / styles[o.type].health + '%')
  })
}
export function boutHUD(g, write) {
  const f = g.fight
  const hud = document.getElementById('hud')
  clashHUD(g, write, hud)
  hud.classList.toggle('fighting', !!f)
  hud.classList.toggle('in-bout', g.contract?.job.bout != null)
  const bar = document.getElementById('stamina')
  bar.hidden = !f
  if (!f) return
  const c = crews[f.team],
    run = g.contract
  bar.style.setProperty('--energy', f.energy + '%')
  bar.classList.toggle('low', f.energy < 18)
  const punch = touch.matches ? 'Punch' : 'Space'
  const dodge = touch.matches ? 'Tap Dodge' : 'Shift'
  const active = f.actors.filter((o) => o.health)
  const counter = active.some((o) => o.wind > 0 && o.wind < 0.28)
  const attack = active.some((o) => o.wind > 0)
  const status = !active.length
    ? f.clash
      ? 'Clash over'
      : 'Round clear'
    : counter
      ? 'Counter · ' + punch
      : attack
        ? touch.matches
          ? dodge
          : 'Dodge · ' + dodge
        : f.energy < 16
          ? 'Rest to recharge'
          : active.every((o) => o.guard)
            ? 'Guard up · Wait'
            : run || f.clash
              ? touch.matches
                ? 'Hold Punch'
                : 'Punch · Space'
              : f.walker
                ? touch.matches
                  ? 'Punch or run'
                  : 'Space to punch'
                : 'Fight or sprint away'
  write(
    'run',
    run
      ? c.name +
          ' · ' +
          Math.ceil(run.job.seconds - run.time) +
          's · ' +
          (run.step + 1) +
          '/' +
          run.job.steps.length
      : f.clash
        ? 'Backing ' +
          crews[f.clash.ally.team].name +
          ' · ' +
          Math.ceil(f.clash.ally.health) +
          ' HP'
        : f.walker
          ? 'Street fight'
          : f.roadside
            ? 'Angry driver'
            : c.name + ' · Rivals',
  )
  write('task', run && !run.started ? 'Move or press ' + punch : status)
  write('dashText', f.evade ? 'Recovering' : 'Stamina')
  write('boostHint', 'Dodge')
  document.getElementById('brakeHint').hidden = false
  document.getElementById('brakeHint').lastChild.nodeValue = ' Punch'
}
