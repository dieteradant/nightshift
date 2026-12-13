import { patrolBoard, patrolHUD, patrolSummary } from './traffic-patrol-view.js'
import { fireCalls, inRange, soak } from './fire.js'
import { canSignal, available, calls, offers, reward } from './medic.js'
import './medic.css'

const pulse =
  '<svg viewBox="0 0 32 26" aria-hidden="true"><path fill="none" stroke="#74dfff" stroke-width="3" stroke-linejoin="round" d="M0 14H8L12 3L18 23L22 11L25 14H32"/></svg>'
const truck = `<svg viewBox="0 0 270 110" aria-hidden="true">
<defs><linearGradient id="van" x2="0.2" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#aec6d9"/></linearGradient>
<radialGradient id="strobe"><stop stop-color="#ff6157"/><stop offset="1" stop-color="#ff2838" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="136" cy="94" rx="120" ry="9" fill="#030916" opacity=".8"/>
<path d="M21 88V26Q21 20 27 20H162V36H195L219 59L248 64V87Z" fill="url(#van)"/>
<path fill="#102336" d="M169 40H192L211 59H169Z M31 33H61V55H31Z"/>
<path fill="#df3946" d="M21 60H219L246 65V71H21Z M32 26H47V31H32ZM139 26H155V31H139Z"/>
<path fill="#0c6884" d="M21 73H248V76H21ZM96 28H106V37L114 32L119 41L111 45L119 49L114 58L106 53V60H96V53L88 58L83 49L91 45L83 41L88 32L96 37Z"/>
<path stroke="#283549" stroke-width="6" d="M17 86H253"/>
<path stroke="#fdf2d5" stroke-width="5" d="M235 70H249"/>
<ellipse cx="177" cy="32" rx="45" ry="32" fill="url(#strobe)"/>
<path stroke="#ff4548" stroke-width="6" d="M165 32H189"/>
<path stroke="white" stroke-width="3" d="M166 31H175"/>
${[62, 205].map((x) => `<circle cx="${x}" cy="86" r="17" fill="#080e18"/><circle cx="${x}" cy="86" r="9" fill="#94a7b9"/><circle cx="${x}" cy="86" r="5" fill="#3a495e"/>`).join('')}
</svg>`
const ladder = `<svg viewBox="0 0 270 110" aria-hidden="true">
<defs><linearGradient id="redPaint" x2="0" y2="1"><stop stop-color="#ff5c4c"/><stop offset="1" stop-color="#ac2029"/></linearGradient></defs>
<ellipse cx="136" cy="94" rx="120" ry="9" fill="#030916" opacity=".8"/>
<path d="M17 85V42H166V30H222L245 56V85Z" fill="url(#redPaint)"/>
<path stroke="#fff1d2" stroke-width="5" d="M18 65H241"/>
<path fill="#102336" d="M173 38H194V56H173Z M200 38H219L234 56H200Z"/>
<path stroke="#8699ac" stroke-width="6" d="M14 85H251"/>
<path stroke="#a9bdd3" stroke-width="4" d="M27 21H185M27 35H185"/>
<path stroke="#b8c5d6" stroke-width="3" d="${Array.from({ length: 11 }, (_, i) => 'M' + (28 + i * 14) + ' 21l7 14 7-14').join(' ')}"/>
<path fill="#dbe1e6" d="M27 48H59V61H27Z M67 48H99V61H67Z M107 48H139V61H107Z"/>
<path stroke="#ff4548" stroke-width="6" d="M192 26H214"/><path stroke="white" stroke-width="3" d="M195 25H205"/>
<path stroke="#fff6bd" stroke-width="6" d="M236 72H246"/>
${[48, 86, 208].map((x) => `<circle cx="${x}" cy="86" r="16" fill="#080e18"/><circle cx="${x}" cy="86" r="9" fill="#94a7b9"/><circle cx="${x}" cy="86" r="5" fill="#3a495e"/>`).join('')}
</svg>`
export function rescueOffers(g, unit = 'ambulance') {
  const ready = available(g)
  const toggle = `<div class="units">${[
    ['ambulance', 'Ambulance'],
    ['fire', 'Fire engine'],
    ['patrol', 'Patrol'],
  ]
    .map(
      ([id, name]) =>
        `<button data-act="${id}" aria-pressed="${unit === id}">${name}</button>`,
    )
    .join('')}</div>`
  if (unit === 'patrol')
    return (
      toggle +
      patrolBoard(g, ready && !g.encounters.active && !g.fight && !g.ferry)
    )
  if (unit === 'fire')
    return `${toggle}<div class="fire-board"><div class="rescue-head"><div><small>Fire response</small><h2>Ladder 8</h2><b>${g.firesOut} fires out this shift</b></div>${ladder}</div>
  <div class="rescue-list">${fireCalls.map((c, id) => `<button data-act="call${id + calls.length}" ${ready ? '' : 'disabled'}><span><b>${c.area}</b><small>${c.limit}s</small></span><strong>$${c.pay} →</strong><span>${c.stops.length} fires · ${[...new Set(c.stops.map((q) => q.name))].join(' → ')}</span></button>`).join('')}</div>
  <p class="boost-help">${ready ? 'Stop in each orange ring. Hold Space or Spray for two seconds to put out the fire. The hose aims automatically.' : 'Finish your current ride and lose the police on a city street to take a call.'}</p></div>`
  return `${toggle}<div class="rescue-head"><div><small>Emergency services</small><h2>Rescue calls</h2><b>${g.rescues} delivered this shift</b></div>${truck}</div>
 <div class="rescue-list">${calls.map((c, id) => `<button data-act="call${id}" ${ready ? '' : 'disabled'}><span><b>${c.area}</b><small>${c.limit}s</small></span><strong>$${c.pay} →</strong><span>${c.pickup.name} → ${c.clinic.name} clinic</span></button>`).join('')}</div>
 <p class="boost-help">${ready ? 'Take an ambulance and stop in each blue ring for 1.5 seconds. Use the siren to clear intersections and pass between moving cars on wide streets. Each hard impact with a patient aboard costs 10% of the fee, up to 50%.' : 'Finish your current ride and lose the police on a city street to take a call.'}</p>`
}
export function rescueSummary(g) {
  if (g.rescue.kind === 'patrol') return patrolSummary(g)
  const r = g.rescue,
    call = offers[r.id]
  if (r.kind === 'fire')
    return `<div class="receipt boost-receipt" style="--ink:#ff975e"><small>Ladder 8 &nbsp; / &nbsp; ${Math.ceil(r.seconds)} seconds</small><h2>${g.goal.name}</h2>
  <strong class="payout">$${call.pay}</strong>
  <p>Fire ${r.step + 1} of ${call.stops.length} · ${Math.floor((100 * r.hold) / soak)}% out</p>
  <p>Stop in the ring and hold Space or Spray. Stay in the fire engine until the last fire is out.</p>
  <button data-act="resume" class="go">Resume call</button><button data-act="files">Saved shifts · K</button>
  <button data-act="endCall">Cancel fire call</button></div>`
  return `<div class="receipt boost-receipt" style="--ink:#74dfff">${pulse}<small>${call.area} &nbsp; / &nbsp; ${Math.ceil(r.seconds)} seconds</small><h2>${g.phase}</h2>
 <strong class="payout">$${reward(r)}</strong>
 <p>Stop in the blue ring for 1.5 seconds ${r.loaded ? 'to hand over the patient.' : 'to load the patient. Then drive to the ' + call.clinic.name + ' clinic.'}</p>
 <p>${r.hits} hard impacts with the patient aboard. Leaving the ambulance ends this call.</p>
 <button data-act="resume" class="go">Resume call</button><button data-act="files">Saved shifts · K</button>
 <button data-act="endCall">Cancel rescue call</button></div>`
}
export function rescueHUD(g, write) {
  const r = g.rescue
  const button = document.getElementById('siren')
  button.hidden = !canSignal(g.p)
  if (!button.hidden) {
    const active = !!g.p.beacon
    button.setAttribute('aria-pressed', String(active))
    write('sirenText', active ? 'Siren on' : 'Siren off')
  }
  document.getElementById('hud').classList.toggle('on-call', !!r)
  const fire = r?.kind === 'fire'
  document.getElementById('hud').classList.toggle('fire-call', fire)
  document
    .getElementById('hud')
    .classList.toggle('on-patrol', r?.kind === 'patrol')
  if (!r) return
  if (r.kind === 'patrol') return patrolHUD(g, write)
  if (fire) {
    const spray = matchMedia('(pointer: coarse)').matches ? 'Spray' : 'Space'
    write(
      'run',
      'Fire ' +
        (r.step + 1) +
        '/' +
        offers[r.id].stops.length +
        ' · $' +
        reward(r) +
        ' · ' +
        Math.ceil(r.seconds) +
        's',
    )
    write(
      'task',
      !inRange(g.p, g.goal)
        ? g.goal.name
        : g.p.speed >= 12
          ? 'Stop in ring'
          : r.hold && g.streams.some((s) => s.engine === g.p)
            ? g.phase
            : 'Hold ' + spray,
    )
    return
  }
  write(
    'run',
    'Rescue  ·  $' + reward(r) + '  ·  ' + Math.ceil(r.seconds) + 's',
  )
  write('task', g.phase)
}
