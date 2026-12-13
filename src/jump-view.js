import './jumps.css'
import { crews } from './dispatch.js'
import {
  jumps,
  approach,
  alongJump,
  eligible,
  tier,
  medalNames,
  medals,
  runUp,
} from './jumps.js'

const touch = matchMedia('(pointer: coarse)')
const controls = () => (touch.matches ? '↑ + N₂O' : 'W + Shift')
export const canVisit = (g, free) =>
  free && eligible(g) && !g.jump && (g.p.damage || 0) < 70
const range = (s) => s.gold + '–' + s.end + ' m'
const metres = (dm) => (dm / 10).toFixed(1) + ' m'
export function jumpBoard(g, free) {
  const open = canVisit(g, free)
  const gold = jumps.filter((s, i) => tier(s, g.jumps[i]) === 3).length
  const tips =
    !free || g.jump
      ? 'Finish your current activity or lose the police before travelling.'
      : !open
        ? 'Get into a working car with more than 30% condition and disconnect any trailer.'
        : 'Hold gas + nitro (' +
          controls() +
          ') to launch. Land between the rails. Each new medal pays the difference. Gold earns crew trust.'
  return `<div class="reel-top"><div><button data-reels>← Lost reels</button><span>City archive</span></div><button data-close aria-label="Close jumps">×</button></div>
 <div class="reel-title"><h2 id="reel-title">Stunt jumps</h2><strong>${gold}<span> / ${jumps.length} gold</span></strong></div>
 <p>${tips}</p>
 <div class="jump-list">${jumps
   .map((s, i) => {
     const crew = crews[s.team],
       best = g.jumps[i],
       rank = tier(s, best)
     return `<div style="--sponsor:${crew.color}">
 <svg viewBox="0 0 32 26" role="img" aria-label="${crew.name}"><title>${crew.name}</title><path d="${crew.mark}"/></svg>
 <div><b>${s.name}</b><small>${s.street}</small></div>
 <div><b>${range(s)}</b><small>Gold · $${s.pay.toLocaleString('en-US')}</small></div>
 <div style="color:${medals[rank]}"><b>${best ? metres(best) : '—'}</b><small>${best ? medalNames[rank] : 'Best'}</small></div>
 <button data-jump="${i}" aria-label="Visit ${s.name}" ${open ? '' : 'disabled'}>${best ? 'Retry' : 'Visit'}</button></div>`
   })
   .join('')}</div>`
}
const panel = document.getElementById('jumpHud')
export function jumpHUD(g, write) {
  const j = g.jump,
    near = approach(g),
    result = !j && !near && g.jumpResult
  const site = j || near || result
  panel.hidden = !site
  if (!site) return
  const s = jumps[site.id],
    c = crews[s.team]
  const phase = j?.phase || (near ? 'approach' : 'result')
  panel.dataset.phase = phase
  const distance = j?.dm
    ? j.dm / 10
    : j
      ? Math.max(0, alongJump(s, g.p) / 9)
      : result
        ? result.dm / 10
        : 0
  const info = result
    ? result.caption
    : near
      ? g.p.damage >= 70
        ? 'Repair your car to use nitro'
        : s.precise && !g.p.boosting
          ? 'Gas first · Nitro at 45 mph'
          : g.p.boosting
            ? 'Hold straight · Nitro engaged'
            : 'Gas + nitro · ' + controls()
      : phase === 'rollout'
        ? 'Hold the landing'
        : distance.toFixed(1) +
          ' m  ·  ' +
          (distance > s.end
            ? 'Overshoot'
            : distance < s.marks[0]
              ? 'In flight'
              : medalNames[tier(s, distance * 10)])
  write('jumpName', s.name)
  write(
    'jumpRange',
    near ? Math.ceil((near.d - runUp) / 9) + ' m to ramp' : 'Gold ' + range(s),
  )
  write('jumpInfo', info)
  const pct = (d) => Math.min(100, (d / s.end) * 100) + '%'
  panel.style.setProperty('--sponsor', result ? medals[result.rank] : c.color)
  s.marks.forEach((v, i) => panel.style.setProperty('--m' + i, pct(v)))
  panel.style.setProperty('--flight', pct(distance))
}
