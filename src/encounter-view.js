import { canPunch } from './scuffle.js'
import { canReport, holdSeconds } from './street-response.js'
import { extractions, withinDoor, pullTime } from './extraction.js'
import { theftPay } from './car-calls.js'
import { reclaimDelay } from './reclaim.js'
import { exposure } from './pockets.js'
import { scenes } from './encounters.js'
import './encounter.css'

const brake = document.querySelector('[data-key="brake"]')
const keep = document.getElementById('keepBag')
const touch = matchMedia('(pointer: coarse)')
export function streetHUD(g, write) {
  const r = g.encounters.active
  const foot = g.p.onFoot
  const angry = g.dispute?.phase === 'approach'
  const driver = g.reclaim
  const hud = document.getElementById('hud')
  hud.classList.toggle('auto-call', !!(r?.theft || r?.ride || driver || angry))
  const horn = document.getElementById('horn')
  const reporting = canReport(g)
  const label = reporting ? 'Report' : 'Horn'
  if (horn.lastChild.nodeValue !== label) horn.lastChild.nodeValue = label
  horn.classList.toggle('report', reporting)
  horn.hidden =
    !reporting &&
    !!(
      foot ||
      g.p.boat ||
      g.room ||
      g.shuttle?.car ||
      (!touch.matches && !driver && !r?.theft && !angry)
    )
  const returning = r?.stage === 'return'
  const carry = r?.stage === 'carry'
  hud.classList.toggle('extract', !!r?.aid)
  document
    .getElementById('hud')
    .classList.toggle('street-call', !!(r || driver || angry))
  document
    .getElementById('hud')
    .classList.toggle('carrying', returning || carry)
  keep.hidden = !returning
  const punching = canPunch(g)
  brake.hidden = foot && !r && !g.fight && !punching
  brake.classList.toggle('street-punch', !!punching)
  const action =
    r?.stage === 'approach'
      ? 'Guard'
      : r?.aid
        ? carry
          ? 'Run'
          : 'Pull'
        : returning
          ? 'Give'
          : 'Grab'
  const key =
    g.fight || punching
      ? 'Punch'
      : foot
        ? action
        : g.p.style === 14
          ? 'Spray'
          : 'P'
  if (brake.textContent !== key) brake.textContent = key
  if (angry && !r) {
    write('run', 'Angry driver')
    write(
      'task',
      touch.matches ? 'Horn or Exit car' : 'Honk · Y   Step out · F',
    )
  }
  if (driver && !r) {
    write(
      'run',
      'Driver returning · ' +
        Math.max(0, reclaimDelay - driver.driver.age).toFixed(1) +
        's',
    )
    write(
      'task',
      touch.matches ? 'Drive away or tap Horn' : 'Drive away or honk · Y',
    )
  }
  if (!r) return
  if (r.aid) {
    const site = extractions[r.id]
    const clock = Math.ceil(r.limit - r.elapsed)
    write('run', 'Rescue · $' + site.pay + ' · ' + clock + 's')
    write('carAction', 'Leave call')
    write(
      'task',
      carry
        ? 'Carry to medic'
        : r.hold
          ? 'Pulling · ' + Math.floor((100 * r.hold) / pullTime) + '%'
          : withinDoor(g.p, site)
            ? touch.matches
              ? 'Hold Pull'
              : 'Hold Space'
            : touch.matches
              ? 'Hold Pull at door'
              : 'Hold Space at door',
    )
    return
  }
  const response = r.response
  const stopped = response?.phase === 'held'
  const seconds = Math.ceil(
    stopped ? holdSeconds - response.time : r.limit - r.elapsed,
  )
  const status = stopped
    ? 'Police stop'
    : response
      ? 'Patrol en route'
      : r.reportUntil
        ? 'Reported'
        : null
  if (r.pocket) {
    const approach = r.stage === 'approach',
      car = r.stage === 'drive'
    const amount = approach ? exposure(g) : r.amount
    const wallet = amount ? '$' + amount : 'Practice'
    write(
      'run',
      (status || (approach ? 'Pickpocket' : 'Wallet')) +
        ' · ' +
        wallet +
        (approach ? '' : ' · ' + seconds + 's'),
    )
    const key = touch.matches ? action : 'Space'
    write(
      'task',
      approach
        ? touch.matches
          ? 'Hold Guard or run'
          : 'Hold Space to guard'
        : stopped
          ? 'Patrol returning wallet'
          : !foot
            ? 'Get out to recover'
            : car
              ? 'Intercept · Hold ' + key
              : 'Chase · Hold ' + key,
    )
    if (car && foot && g.targetCar === r.car)
      write('carAction', 'Recover wallet')
    return
  }
  if (r.theft || r.ride) {
    const moving = r.stage === 'drive'
    brake.hidden = foot && moving
    write(
      'run',
      r.ride
        ? (status || (moving ? 'Car stolen' : 'Protect your car')) +
            ' · ' +
            seconds +
            's'
        : (status || 'Auto theft') +
            ' · $' +
            theftPay(g) +
            ' · ' +
            seconds +
            's',
    )
    if (returning) {
      write('task', r.hold > 0 ? 'Handing back…' : 'Stop in the mint ring')
      write('stash', 'Keep car · +1 ★')
      if (!g.exiting) write('carAction', 'Abandon car')
    } else if (moving) {
      write(
        'task',
        foot
          ? touch.matches
            ? 'Get close · Recover car'
            : 'Get close · F to recover'
          : 'Follow the car · Exit to recover',
      )
      if (foot && g.targetCar === r.car) write('carAction', 'Recover car')
      if (r.ride && stopped) write('task', 'Police will park your car')
      else if (r.ride && foot && reporting)
        write(
          'task',
          touch.matches ? 'Recover car or Report' : 'Recover · F   Report · Y',
        )
      else if (stopped && response.reported)
        write(
          'task',
          touch.matches
            ? 'Recover now or wait for $100'
            : 'F to recover or wait for $100',
        )
    } else {
      write(
        'task',
        foot
          ? touch.matches
            ? 'Stop thief · Hold Grab'
            : 'Stop thief · Hold Space'
          : touch.matches
            ? 'Get close · Tap Horn'
            : 'Get close · Honk with Y',
      )
    }
    return
  }
  const site = scenes[r.id]
  const btn = touch.matches ? action : 'Space'
  const car = r.stage === 'drive'
  const words = !foot
    ? 'Exit car to help'
    : returning
      ? 'Return bag · ' + btn
      : car
        ? 'Intercept car · ' + btn
        : r.stage === 'door'
          ? 'Grab bag · ' + btn
          : touch.matches
            ? 'Chase · Hold Grab'
            : 'Chase · Hold Space'
  write(
    'run',
    (status || 'Bag chase') + ' · $' + site.pay + ' · ' + seconds + 's',
  )
  write(
    'task',
    stopped && response.reported ? 'Grab bag or wait for $100' : words,
  )
  if (foot && car && g.targetCar === r.car) write('carAction', 'Intercept car')
  if (returning) write('stash', 'Keep $' + (site.pay + 300) + ' · +1 ★')
}
