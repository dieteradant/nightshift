import { precincts, heldCar } from './precincts.js'
import { specs } from './models.js'
import './precinct.css'
const el = (id) => document.getElementById(id)
export function updateBays(game) {
  const group = el('impoundBays')
  const active = game.parked.filter((c) => c.precinct != null)
  group.hidden = !active.length
  for (const [i, opt] of Array.from(group.children).entries()) {
    const car = active.find((c) => c.precinct === i)
    opt.hidden = opt.disabled = !car
    if (car)
      opt.textContent =
        String(i + 1).padStart(2, '0') +
        ' · ' +
        precincts[i].name +
        ' · ' +
        specs(car).name
  }
}
export function precinctHUD(g, write) {
  const b = g.booking,
    card = el('booking')
  const atBay =
    g.p.onFoot &&
    !g.room &&
    !g.heat &&
    !g.fight &&
    g.targetCar?.precinct != null
  card.hidden = !(
    b &&
    g.clock - b.at < 4.2 &&
    g.p.onFoot &&
    !g.room &&
    !g.heat &&
    !g.fight
  )
  if (!card.hidden) {
    const q = precincts[b.id]
    write(
      'stationNumber',
      'Precinct ' + String(q.id + 1).padStart(2, '0') + ' · ' + q.name,
    )
    write('bookStars', '★'.repeat(b.stars))
    write('fine', b.fine ? '−$' + b.fine : 'No fine')
    write(
      'property',
      b.held && heldCar(g, b.id)
        ? 'Car released · No extra fee'
        : 'Released on foot',
    )
  }
  if (!atBay) return
  const c = g.targetCar
  write('carAction', 'Collect car')
  if (
    !g.vitals.track &&
    !g.encounters.active &&
    !g.findBay &&
    !g.contract &&
    !g.shuttle &&
    !g.boostRun &&
    !g.taxi
  ) {
    write('run', 'Impound · ' + precincts[c.precinct].name)
    write('task', specs(c).name + ' · ' + (100 - c.damage) + '% condition')
  }
}
