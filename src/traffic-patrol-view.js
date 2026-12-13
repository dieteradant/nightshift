import {
  patrols,
  policeCar,
  nearbyDriver,
  localPatrol,
  patrolPay,
  followTime,
  stopTime,
} from './traffic-patrol.js'
import { models, specs } from './models.js'
import { box, line, glow } from './city.js'

const cruiser = `<svg viewBox="0 0 260 112" aria-hidden="true">
<defs><linearGradient id="unit-blue" x2="0" y2="1"><stop stop-color="#4c70a1"/><stop offset="1" stop-color="#152139"/></linearGradient></defs>
<ellipse cx="130" cy="93" rx="117" ry="10" fill="#060d20" opacity=".8"/>
<path fill="url(#unit-blue)" stroke="#82add9" stroke-width="2" d="M12 82V58L60 50L93 27H158L197 51L234 57L249 73V86H20Z"/>
<path fill="#091624" d="M73 50L97 31H118V51ZM125 31H154L184 51H125Z"/>
<path fill="#e2ecf6" d="M72 54H185L179 84H76Z"/>
<path fill="#255585" d="M114 60L128 56L142 60V69L128 81L114 69Z"/>
<path fill="#fff" d="M128 59L131 64L137 65L132 69L133 75L128 72L123 75L124 69L119 65L125 64Z"/>
<path fill="#ff4356" d="M12 60H35V67H12ZM103 18H124V26H103Z"/>
<path fill="#83dfff" d="M128 18H149V26H128ZM217 61H234L242 70H220Z"/>
${[50, 207].map((x) => `<circle cx="${x}" cy="81" r="18" fill="#080f1c" stroke="#688fb2" stroke-width="2"/><circle cx="${x}" cy="81" r="8" fill="#647b96"/>`).join('')}</svg>`
export function patrolBoard(g, ready) {
  const local = nearbyDriver(g)
  return `<div class="rescue-head"><div><small>Motor division</small><h2>Traffic patrol</h2><b>${g.patrolStops} stops this shift</b></div>${cruiser}</div>
 <div class="rescue-list">${patrols
   .map((job, id) => {
     const here = id === localPatrol
     const unit =
       policeCar(g.p) && g.p.damage < 100
         ? specs(g.p).name
         : models[job.unit]?.name
     const details = here
       ? local
         ? 'Follow nearby ' + specs(local).name
         : unit
           ? 'Look for traffic ahead'
           : 'Requires cruiser or Atlas'
       : unit +
         ' · ' +
         job.road.name +
         ' · ' +
         (!job.turns
           ? 'Direct stop'
           : job.turns === 1
             ? 'Tail 1 crossing'
             : 'Tail 2 crossings')
     return `<button data-act="beat${id}" ${ready && (!here || local) ? '' : 'disabled'}><span><b>${job.area}</b><small>${job.limit}s</small></span><strong>$${job.pay} →</strong><span>${details}</span></button>`
   })
   .join('')}</div>
 <p class="boost-help">${ready ? 'Follow the marked car. For a tail, keep your siren off until the signal. Switch it on with L or Siren, stay 5–20 m behind for two seconds, then stop behind the driver. Earn $150 extra for avoiding hard impacts.' : 'Finish your current ride or street call and lose the police before starting patrol.'}</p>`
}
export function patrolHint(g) {
  const r = g.rescue
  if (r.stage === 'trail')
    return 'Keep your siren off and follow within 40 m as the driver clears each crossing.'
  if (r.stage === 'clear')
    return 'Follow through the intersection. Give the driver room to stop.'
  if (r.stage === 'stop')
    return 'Keep the siren on and stop 5–14 m behind the driver for 1.25 seconds.'
  return 'Switch on the siren with L or Siren and follow 5–20 m behind for two seconds.'
}
export function patrolSummary(g) {
  const r = g.rescue
  return `<div class="receipt boost-receipt" style="--ink:#74dfff"><small>Traffic patrol &nbsp; / &nbsp; ${Math.ceil(r.seconds)} seconds</small><h2>${g.phase}</h2>
 <strong class="payout">$${patrolPay(r)}</strong>
 <p>${patrolHint(g)}</p>
 <p>${r.clean ? 'Includes $150 for avoiding hard impacts.' : 'Hard impact · $150 bonus lost.'} Leaving the unit or gaining heat ends patrol.</p>
 <button data-act="resume" class="go">Resume patrol</button><button data-act="files">Saved shifts · K</button>
 <button data-act="endCall">Cancel patrol</button></div>`
}
export function patrolHUD(g, write) {
  const r = g.rescue,
    trail = r.stage === 'trail',
    toggle = g.p.beacon === trail
  const action = matchMedia('(pointer: coarse)').matches
    ? 'Tap siren'
    : 'L · Siren'
  const out = trail && Math.hypot(g.p.x - r.car.x, g.p.y - r.car.y) > 360
  write('run', 'Patrol · $' + patrolPay(r) + ' · ' + Math.ceil(r.seconds) + 's')
  write(
    'task',
    toggle
      ? action + (trail ? ' off' : ' on')
      : out
        ? 'Get within 40 m'
        : g.phase,
  )
}
export function patrolMarker(g, game) {
  const r = game.rescue,
    c = r.car
  const trail = r.stage === 'trail',
    stop = r.stage === 'stop'
  const color = trail ? '#ffd482' : stop ? '#73ffca' : '#7aeaff'
  g.save()
  g.translate(c.x, c.y)
  glow(g, 0, 0, 58, color, 0.2)
  g.save()
  g.rotate(c.a)
  for (const x of [-18, 18])
    for (const y of [-30, 30]) {
      for (const [ink, w] of [
        ['#05121d', 5],
        [color, 2.4],
      ]) {
        line(g, x, y, x * 0.4, y, ink, w)
        line(g, x, y, x, y * 0.58, ink, w)
      }
    }
  if (!trail) {
    const end = stop ? 126 : 175
    g.globalAlpha = 0.16
    box(g, -19, 49, 38, end - 49, color, 8)
    g.globalAlpha = 0.85
    g.setLineDash([6, 5])
    for (const d of [-1, 1]) line(g, d * 19, 49, d * 19, end, color, 1.8)
  }
  g.restore()
  const fraction = trail
    ? r.seen / patrols[r.id].turns
    : r.hold / (stop ? stopTime : followTime)
  box(g, -42, -67, 84, 24, '#050e20ed', 5)
  g.fillStyle = color
  g.font = "italic 800 14px 'Barlow Condensed'"
  g.textAlign = 'center'
  g.fillText(specs(c).name.toUpperCase(), 0, -51)
  box(g, -37, -47, 74, 2, '#445069')
  if (fraction) box(g, -37, -47, 74 * fraction, 2, color)
  g.restore()
}
