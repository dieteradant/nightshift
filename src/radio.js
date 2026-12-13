import { stations, docks } from './places.js'
import { ready } from './score.js'

const record = (index, label, x, y) => ({
  ...stations[index].entry,
  inside: stations[index].entry,
  label,
  spot: { x, y },
})
const gate = (x, y, label, radius = 140) => ({ x, y, label, radius })
const buoy = (x, y, label) => ({ ...gate(x, y, label, 170), boat: true })

export const episodes = [
  {
    name: 'Soundcheck',
    area: 'Midtown',
    seconds: 50,
    pay: 1500,
    brief:
      'The pirate station needs a transmitter. Take the Vela north on Sixth, turn left on 57th and brake at Eighth. Three hard hits will ruin the gear.',
    start: { x: 3600, y: -1080, a: 0, foot: true },
    car: {
      x: 3626,
      y: -1080,
      a: 0,
      style: 3,
      parked: true,
      speed: 0,
      marked: true,
    },
    hits: 3,
    steps: [
      { take: true, label: 'F • Take the Vela' },
      gate(3626, -2790, 'North on Sixth'),
      gate(3626, -4230, 'Left on West 57th', 85),
      gate(2400, -4230, 'Pass Seventh Avenue'),
      { ...gate(1210, -4230, 'Brake at Eighth', 185), stop: true },
    ],
    outro: 'The transmitter is up. A drum machine kicks in over Midtown.',
    layer: 'Drums',
  },
  {
    name: 'Deep Cut',
    area: 'Lower East Side → Brooklyn',
    seconds: 85,
    pay: 2500,
    brief:
      'Pick up the master at Orchard Records. Take the subway from Delancey to High St in Brooklyn. Bring the disc to the counter at Brooklyn Vinyl. Walk into each gold ring.',
    start: { ...stations[8].entry, foot: true },
    steps: [
      record(8, 'Get the master disc', 0, -62),
      { ...stations[8], inside: stations[8], label: 'Enter Delancey St' },
      { train: stations[15], label: 'Ride to High St • Brooklyn' },
      record(15, 'Deliver at Brooklyn Vinyl', 0, -62),
    ],
    outro:
      'Brooklyn cuts a bass line into the mix. The river relay is the last link.',
    layer: 'Bass',
  },
  {
    name: 'On the Air',
    area: 'East River → Seaport',
    seconds: 105,
    pay: 5000,
    brief:
      'Test the signal under Brooklyn Bridge. Swing back through the river gates, dock at South Street Seaport and reach the DJ booth inside Exchange Lounge on foot.',
    start: { x: 10975, y: 38500, a: 0, boat: true },
    steps: [
      buoy(10975, 36400, 'Tune the first relay'),
      buoy(10975, 34200, 'Under Brooklyn Bridge'),
      buoy(10600, 33600, 'Turn left at the buoy'),
      buoy(10300, 35100, 'Back under the bridge'),
      buoy(9750, 37350, 'West to the Seaport'),
      {
        ...docks[5].boat,
        boat: true,
        dock: docks[5],
        label: 'F • Dock at South St',
      },
      { ...gate(8250, 37362, 'Sprint south along the pier', 38), foot: true },
      { ...gate(7470, 37180, 'Cross to Wall Street', 48), foot: true },
      { ...gate(7110, 37380, 'Turn north at Hanover', 45), foot: true },
      record(12, 'Reach Exchange Lounge', 78, -51),
    ],
    outro:
      'You’re live. The whole city can hear the finished track on Night Radio.',
    layer: 'Keys',
  },
].map((job, episode) => ({ ...job, episode }))

export function settleEpisode(file, run) {
  const { job, result: r } = run
  const { best } = file.radio
  const previous = best[job.episode]
  r.record = !previous || r.elapsed < previous
  r.reward = previous ? job.pay / 2 : job.pay
  if (r.record) best[job.episode] = r.elapsed
  file.cash += r.reward
}
export function availableEpisode(file, i) {
  return Number.isInteger(i) && !!episodes[i] && ready(file.radio, i)
}
