// The index is the vehicle style in the world and in saved shifts.
// Speed is in world units per second, shown at 4 units per mph.
function model(name, type, speed, power, steer, grip, brake, price = 0) {
  return { name, type, speed, power, steer, grip, brake, price }
}
export const atlas = 18
export const models = [
  model('Crosstown', 'Cab', 348, 1, 1.04, 1.05, 1.04, 180),
  model('Regent', 'Cab', 355, 0.96, 0.96, 1.03, 1, 205),
  model('Pico', 'Compact', 330, 1.11, 1.15, 1.12, 1.08, 160),
  model('Vela', 'Coupe', 395, 1.13, 1.02, 0.92, 1.04, 240),
  model('Sterling', 'Sedan', 367, 0.99, 0.97, 1, 1, 200),
  model('Empire', 'Tourer', 388, 1.06, 0.94, 0.95, 0.97, 255),
  model('Skip', 'Compact', 350, 1.15, 1.1, 1.08, 1.08, 195),
  model('Metro', 'Cab', 340, 1.04, 1.06, 1.09, 1.03, 175),
  model('Interceptor', 'Patrol', 405, 1.17, 1.02, 1.11, 1.13),
  model('Relay', 'Courier', 365, 1, 1, 1, 1),
  model('Beacon', 'Ambulance', 325, 0.92, 0.92, 0.95, 0.97),
  model('Kestrel', 'Street', 372, 1.21, 1.19, 1.37, 1.18),
  model('Undertow', 'Drift', 416, 1.32, 1.07, 0.72, 1.14),
  model('Solstice', 'Sprint', 478, 1.48, 1.02, 1.22, 1.28),
  model('Ladder 8', 'Fire engine', 302, 0.89, 0.93, 1.08, 1.15),
  model('Nightliner', 'Minibus', 292, 0.83, 0.93, 1.09, 1.18),
  model('Mastodon', 'Tractor', 236, 0.74, 0.81, 2.1, 0.92),
  model('Osprey', 'Tow truck', 254, 0.83, 0.94, 2, 1.04),
  model('Atlas', 'Patrol van', 326, 1.05, 0.89, 1.52, 1.15),
]
export const builds = [
  {
    style: 11,
    need: 1,
    base: 6,
    finish: 3,
    color: '#52f4dc',
    perk: 'Tight turns · high grip',
  },
  {
    style: 12,
    need: 4,
    base: 5,
    finish: 5,
    color: '#ce98ff',
    perk: 'Power slides · loose rear',
  },
  {
    style: 13,
    need: 8,
    base: 3,
    finish: 2,
    color: '#ffbf59',
    perk: 'Fastest launch · 120 mph',
  },
]
export const stock = models.filter((m) => m.price)
export const specs = (c) => models[c.style] ?? models[9]
export const ledger = (data) =>
  stock.map((m, i) =>
    Number.isSafeInteger(data?.[i]) && data[i] > 0 ? data[i] : 0,
  )
export const collected = (book) => book.filter(Boolean).length
export function recyclable(c) {
  return (
    !!models[c.style]?.price &&
    c.breakdown == null &&
    c.space == null &&
    !c.blaze &&
    c.extraction == null &&
    c.site == null &&
    !c.loan &&
    !c.courtesy &&
    !c.marked &&
    !c.unitLoan &&
    c.crewLoan == null &&
    !c.boostTarget &&
    !c.boat &&
    !c.onFoot
  )
}
