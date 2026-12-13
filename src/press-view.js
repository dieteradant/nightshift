import { pressStatus, partFor, readyAt } from './press.js'
import { supplies } from './recovery.js'
import { specs } from './models.js'
export function pressHUD(g, write, touch) {
  const info = pressStatus(g)
  if (!info) return
  const { plot, car, job, aligned, deal, action, age, bonus, ready } = info
  if (!g.p.onFoot && (g.p.style === 16 || g.p.style === 17)) return
  const button = document.getElementById('hitch')
  if (action) {
    button.hidden = false
    write('hitchAction', action)
    button.classList.add('ready')
  }
  write('street', plot.name.split(' · ')[1] + ' / Salvage')
  const name = job ? specs(job).name : car ? specs(car).name : 'Yard'
  write('run', 'Salvage · ' + name)
  let hint
  if (job) {
    if (ready)
      hint = action
        ? bonus.full
          ? 'Slot full · Sell part'
          : bonus.s.name + ' ready'
        : 'Walk to the pickup bin'
    else
      hint =
        (job.paid ? 'Sorting parts' : 'Crushing car') +
        ' · ' +
        Math.ceil(readyAt - age) +
        's'
  } else if (!car) hint = 'Park a street car on DROP'
  else if (!deal)
    hint = car.space != null ? 'Registered · Protected' : 'Street cars only'
  else if (!aligned) hint = 'Stop on the DROP pad'
  else if (!g.p.onFoot)
    hint =
      g.p.speed > 12 ? 'Brake to stop' : touch ? 'Tap Exit car' : 'Step out · F'
  else if (!action) hint = 'Walk to the parked car'
  else hint = '$' + deal.pay + ' + ' + supplies[partFor(car.style)].name
  write('task', hint)
}
