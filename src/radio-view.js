import { episodes } from './radio.js'
import { thresholds, ready } from './score.js'
import './radio.css'

const number = (n) => n.toLocaleString('en-US')
export const station = {
  name: 'Night Radio',
  color: '#ffce76',
  mark: 'M1 10h4v6H1zM8 4h4v18H8zM15 0h4v26h-4zM22 6h4v14h-4zM29 10h3v6h-3z',
}
export function scoreHUD(g, write) {
  const { score, multiplier } = g.radio
  write('careerScore', number(score) + ' pts')
  write('chain', '×' + multiplier)
  const f = g.scoreFlash
  write(
    'scorePrize',
    f && f.until > g.clock
      ? (f.points ? '+' + number(f.points) + ' · ' : '') +
          (f.unlocked ? 'J → Radio' : f.label)
      : '',
  )
}
export function scoreLine(result) {
  if (!result) return ''
  return (
    '<div class="points-line">' +
    (result.success
      ? '+' +
        number(result.points) +
        ' pts · ×' +
        result.multiplier +
        (result.unlocked ? ' · Radio unlocked' : '')
      : 'Multiplier reset to ×1') +
    '</div>'
  )
}
export function album(card, id, busy, inCar) {
  const job = episodes[id],
    done = card.best[id],
    price = done ? job.pay / 2 : job.pay,
    available = ready(card, id),
    need = thresholds[id],
    percent = Math.min(100, (card.score * 100) / need)
  return `<div class="radio-banner">
    <div><small>96.4 FM &nbsp; / &nbsp; ${card.best.every(Boolean) ? 'Live across NYC' : 'Story · ' + card.best.filter(Boolean).length + ' of 3'}</small>
    <h2>Night Radio</h2>
    <b>${number(card.score)} pts <i>×${card.multiplier}</i></b></div>
    ${inCar ? '<button class="open-tuner" data-act="tuner">FM tuner ↗</button>' : ''}
    <span class="radio-disc"></span>
    <span class="dial">${Array.from({ length: 48 }, (_, i) => '<i style="height:' + (15 + 70 * Math.abs(Math.sin(i * 0.23) * Math.sin(i * 0.65))) + '%"></i>').join('')}</span>
    </div>
    <div class="radio-grid">
    <div><small>Episodes &nbsp; / &nbsp; Career score</small>
    ${episodes
      .map(
        (
          e,
          i,
        ) => `<button data-act="track${i}" class="ticket ${i === id ? 'chosen' : ''}" aria-pressed="${i === id}">
    <span class="serial">${card.best[i] ? '✓' : '0' + (i + 1)}</span>
    <span><b>${e.name}</b><small>${e.area}</small></span><strong>${number(thresholds[i])}</strong></button>`,
      )
      .join('')}
    <p>Earn one point per dollar. Each payout raises your multiplier up to ×5. An arrest, a lost life or a failed contract resets it. Score extra for jumps and drifts in free play.</p></div>
    <div>
      <small>${job.seconds} sec &nbsp; / &nbsp; $${number(price)} &nbsp; / &nbsp; ${job.layer}${done ? ' ✓ · ' + (done / 100).toFixed(2) + 's' : ''}</small>
      <h2>${job.name}</h2><p>${job.brief}</p>
      <div class="dial-score"><i style="width:${percent}%"></i></div>
      ${available ? (busy ? '<p class="closed">Finish your ride or lose the police first.</p>' : '<button class="go" data-act="episode">' + (done ? 'Replay' : 'Start episode') + ' &nbsp; →</button>') : `<p class="closed">${id && !card.best[id - 1] ? 'Finish ' + episodes[id - 1].name + ' first. ' : ''}${card.score < need ? number(need - card.score) + ' points to go.' : ''}</p>`}
      <div class="mix-controls"><span>${
        card.best[0]
          ? 'Sound on with M · ' +
            episodes
              .filter((e, i) => card.best[i])
              .map((e) => e.layer)
              .join(' + ')
          : 'Win episodes to build the soundtrack.'
      }</span>
      <button data-act="mix">${card.muted ? 'Unmute music' : 'Mute music'}</button></div>
    </div></div>`
}
export function episodeSummary(run) {
  const { job, step, result: r } = run
  return `<div class="receipt radio-receipt">
    <small>Night Radio &nbsp; / &nbsp; Episode 0${job.episode + 1}</small>
    <h2>${r ? (r.success ? (job.episode === 2 ? 'You’re live' : 'Track unlocked') : 'Off the air') : job.name}</h2>
    ${
      r?.success
        ? `<strong class="payout">+$${number(r.reward)}</strong><p>${(r.elapsed / 100).toFixed(2)} s${r.record ? ' · Personal best' : ''} · ${job.layer} ✓</p><p>${job.outro}</p><p>Press M for sound during play.</p>`
        : r
          ? `<p>${r.reason}</p>`
          : `<p>${job.brief}</p><small>${job.steps[step].label} · ${Math.ceil(job.seconds - run.time)}s left</small>
    <button class="go" data-act="resume">Resume</button><button data-act="files">Saved shifts · K</button>`
    }
    ${r ? '<button data-act="album" class="' + (r.success ? 'go' : '') + '">Back to Night Radio</button>' : ''}
    <button data-act="episode" class="${r && !r.success ? 'go' : ''}">Retry episode</button>
    <button data-act="leave">${r ? 'Return to shift' : 'Abandon episode'}</button>
    </div>`
}
