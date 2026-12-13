import { along, roads } from './island.js'
import { stations, docks } from './places.js'

const curb = (id, s, side = 1) => along(roads[id], s, side * (roads[id].w + 10))
const foot = (point, label, hold = 0) => ({
  ...point,
  label,
  hold,
  foot: true,
  direct: true,
  radius: 36,
})
const car = (point, style) => ({
  ...point,
  style,
  parked: true,
  marked: true,
  speed: 0,
})
const gate = (point, label, stop = false) => ({
  ...point,
  label,
  stop,
  direct: true,
  radius: stop ? 108 : 95,
})
const diner = stations[0].entry
const lounge = stations[12].entry

const decision = { choice: true, label: 'Incoming call • Choose a crew' }
const record = (id, x, y) => [
  { train: stations[id], label: 'Ride to ' + stations[id].name },
  {
    ...stations[id].entry,
    inside: stations[id].entry,
    label: 'F • Enter ' + stations[id].entry.name,
    spot: { x, y },
  },
]
const buoy = (x, y, label) => ({
  x,
  y,
  label,
  boat: true,
  direct: true,
  radius: 170,
})
const castOff = {
  ...buoy(docks[5].boat.x, docks[5].boat.y, 'F • Launch at the Seaport'),
  radius: 205,
}
const moor = (id, label) => ({
  ...docks[id].boat,
  boat: true,
  direct: true,
  dock: docks[id],
  label,
})
// The first six IDs are also used by City Lights. Keep those stable.
export const firstFinale = 6
export const phones = [
  {
    name: 'Split Seconds',
    area: 'Upper West Side',
    caller: 'Vic',
    pay: 550,
    seconds: 22,
    brief:
      'My stopwatch died. Run north up Columbus and hit both timing mats. Stay on this sidewalk.',
    start: { x: 103, y: -7850, a: 0 },
    steps: [
      foot({ x: 103, y: -8020 }, 'Run north to the first mat'),
      foot({ x: 103, y: -8260 }, 'Sprint to the finish'),
    ],
  },
  {
    name: 'Pit Window',
    area: 'Hell’s Kitchen',
    caller: 'Vic',
    pay: 1350,
    seconds: 42,
    brief:
      'The crew needs fresh tires. Take the Relay north up Ninth. Stop at both pits for two seconds each to unload.',
    start: { x: 103, y: 1140, a: 0 },
    car: car({ x: 70, y: 1140, a: 0 }, 9),
    steps: [
      { take: true, label: 'F • Take the Relay' },
      { ...gate({ x: 70, y: 320 }, 'Stop at pit one', true), hold: 2 },
      { ...gate({ x: 70, y: -1020 }, 'Stop at pit two', true), hold: 2 },
    ],
  },
  {
    name: 'Table for Two',
    area: 'Times Square',
    caller: 'Ada',
    pay: 650,
    seconds: 32,
    brief:
      'The photographer left a roll of film north of the diner. Grab it on foot and take it inside Broadway Diner.',
    start: { x: 1986, y: 2220, a: 0 },
    steps: [
      foot({ x: 2015, y: 2370 }, 'Pick up the film'),
      { ...diner, inside: diner, label: 'F • Enter Broadway Diner' },
    ],
  },
  {
    name: 'Off the Air',
    area: 'Lower East Side',
    caller: 'Ada',
    pay: 1450,
    seconds: 48,
    brief:
      'Our street broadcast keeps dropping out. Stand still at each relay for two seconds to tune it. The middle one is across East Broadway.',
    start: curb(343, 100),
    steps: [
      foot(curb(343, 310), 'Tune the first relay', 2),
      foot(curb(343, 590, -1), 'Cross to the second relay', 2),
      foot(curb(343, 965), 'Tune the final relay', 2),
    ],
  },
  {
    name: 'Closing Bell',
    area: 'Financial District',
    caller: 'Sal',
    pay: 850,
    seconds: 40,
    brief:
      'The dockworkers left their tickets at Wall and Hanover. Pick them up, then slip into Exchange Lounge before the doors close.',
    start: curb(5154, 340),
    steps: [
      foot(curb(5154, 17), 'Walk west for the tickets'),
      { ...lounge, inside: lounge, label: 'F • Enter Exchange Lounge' },
    ],
  },
  {
    name: 'Front Street Express',
    area: 'DUMBO',
    caller: 'Sal',
    pay: 1600,
    seconds: 26,
    brief:
      'Take the Sterling along Front Street. Pass both cameras at 35 mph or faster and stop at the loading bay. Circle back if you miss a camera.',
    start: curb(993, 100),
    car: car(along(roads[993], 100, 18), 4),
    steps: [
      { take: true, label: 'F • Take the Sterling' },
      { ...gate(along(roads[993], 525, 18), 'Camera one • 35+ mph'), mph: 35 },
      { ...gate(along(roads[843], 200, 18), 'Camera two • 35+ mph'), mph: 35 },
      gate(along(roads[843], 585, 18), 'Stop at the loading bay', true),
    ],
  },
  {
    name: 'Photo Finish',
    area: 'Sixth Avenue',
    caller: 'Vic',
    seconds: 55,
    brief:
      'Take the Vela north on Sixth. Stop at the photo booth to collect the only print of last night’s race.',
    start: { x: 3703, y: 540, a: 0 },
    car: car({ x: 3666, y: 540, a: 0 }, 3),
    steps: [
      { take: true, label: 'F • Take the Vela' },
      {
        ...gate({ x: 3666, y: 200 }, 'Stop at the photo booth', true),
        hold: 0.6,
      },
      decision,
    ],
    question:
      'The finish was a dead heat. Vic wants a private ruling. Ada wants it on the air.',
    offers: [
      {
        team: 0,
        pay: 2200,
        title: 'To the judges',
        brief: 'Turn left on 53rd. Stop at Seventh to hand over the print.',
        outro: 'Vic splits the purse between the drivers.',
        steps: [
          gate({ x: 3650, y: -1400 }, 'Left on West 53rd'),
          gate({ x: 3000, y: -1435 }, 'West toward Seventh'),
          {
            ...gate({ x: 2400, y: -1435 }, 'Stop at the judges’ stand', true),
            radius: 175,
            hold: 1,
          },
        ],
      },
      {
        team: 1,
        pay: 3100,
        title: 'Live on Sixth',
        brief: 'Stay on Sixth. Pass two cameras at 50+ mph and stop at 57th.',
        outro: 'Ada puts both finishers on the front page.',
        steps: [
          { ...gate({ x: 3666, y: -950 }, 'Camera one • 50+ mph'), mph: 50 },
          { ...gate({ x: 3666, y: -3020 }, 'Camera two • 50+ mph'), mph: 50 },
          {
            ...gate({ x: 3666, y: -4200 }, 'Stop at the broadcast van', true),
            radius: 160,
          },
        ],
      },
    ],
  },
  {
    name: 'The Last Pressing',
    area: 'Chinatown',
    caller: 'Ada',
    seconds: 65,
    brief:
      'A station agent found the only surviving copy of a live set. Meet her inside Canal Street station.',
    start: { x: 6156, y: 28780, a: 0.06 },
    steps: [
      {
        ...stations[9],
        inside: stations[9],
        label: 'F • Enter Canal St station',
      },
      decision,
    ],
    question:
      'Ada promised the record to a neighborhood shop. Sal offers more for a private show.',
    offers: [
      {
        team: 1,
        pay: 2400,
        title: 'First listen',
        brief:
          'Ride to High St in Brooklyn. Bring the record to the counter at Brooklyn Vinyl.',
        outro: 'The shop opens early. The whole block hears the set.',
        steps: record(15, 0, -62),
      },
      {
        team: 2,
        pay: 3200,
        title: 'Guest list',
        brief:
          'Ride to Wall St. Deliver the record to the DJ inside Exchange Lounge.',
        outro: 'Sal closes the doors and drops the needle.',
        steps: record(12, 78, -51),
      },
    ],
  },
  {
    name: 'Midnight Manifest',
    area: 'South Street Seaport',
    caller: 'Sal',
    seconds: 85,
    brief:
      'Collect the crate of racing parts at the Seaport pier. Hold still for a second while we seal it.',
    start: { x: 8630, y: 36960, a: 0 },
    steps: [
      {
        ...foot(
          { x: docks[5].x, y: docks[5].y },
          'Stop at the pier for the crate',
          1,
        ),
        radius: 56,
        pickup: docks[5],
      },
      decision,
    ],
    question:
      'Sal booked a delivery to Brooklyn Heights. Vic needs those parts in DUMBO before the race.',
    offers: [
      {
        team: 2,
        pay: 2600,
        title: 'Signed and sealed',
        brief:
          'Launch at the pier. Follow the southern buoys to Brooklyn Heights and dock.',
        outro: 'Sal signs the manifest. The night crew clocks out on time.',
        steps: [
          castOff,
          buoy(9800, 37350, 'Southeast to the first buoy'),
          buoy(10975, 38450, 'Pass the south buoy'),
          moor(11, 'F • Dock at Brooklyn Heights'),
        ],
      },
      {
        team: 0,
        pay: 3600,
        title: 'Under the bridge',
        brief:
          'Launch at the pier. Pass under Brooklyn Bridge, round the north buoy and dock in DUMBO.',
        outro: 'The crew gets the car running before the starting flag.',
        steps: [
          castOff,
          buoy(9750, 37100, 'East to the first buoy'),
          buoy(10975, 36400, 'North toward the bridge'),
          buoy(10975, 33700, 'Under the bridge'),
          buoy(10975, 35500, 'Turn back toward DUMBO'),
          moor(10, 'F • Dock at DUMBO Landing'),
        ],
      },
    ],
  },
].map((j, phone) => ({
  ...j,
  phone,
  team: j.offers ? phone - firstFinale : Math.floor(phone / 2),
  start: { ...j.start, foot: true, kind: 'phone', name: j.area + ' phone' },
}))

export function unlockedPhone(file, id) {
  return (
    Number.isInteger(id) &&
    !!phones[id] &&
    (id >= firstFinale
      ? [0, 1].every((n) => !!file.phones[phones[id].team * 2 + n])
      : id % 2 === 0 || !!file.phones[id - 1])
  )
}

export function choosing(run) {
  return !!(run?.job.offers && !run.result && run.job.steps[run.step]?.choice)
}

export function phoneJob(id, deal) {
  const base = phones[id]
  if (deal == null) return base
  if (!base?.offers || (deal !== 0 && deal !== 1)) return
  const offer = base.offers[deal]
  return {
    ...base,
    deal,
    client: offer.team,
    rival: base.offers[1 - deal].team,
    ending: base.team * 2 + deal,
    pay: offer.pay,
    brief: offer.brief,
    steps: [...base.steps.slice(0, -1), ...offer.steps],
  }
}

export function chooseDeal(g, deal) {
  const run = g.contract
  if (deal == null || !choosing(run)) return false
  const job = phoneJob(run.job.phone, deal)
  if (!job) return false
  run.job = job
  g.onEvent('checkpoint', job.steps[run.step].label)
  return true
}

export function linesOpen(g) {
  return (
    !g.contract &&
    !g.shuttle &&
    !g.taxi &&
    !g.rescue &&
    !g.boostRun &&
    !g.getaway &&
    !g.heat &&
    !g.room?.to &&
    !g.encounters.active &&
    g.clock >= g.resetUntil &&
    !g.p.air &&
    !!g.vitals.lives
  )
}
export function localPhone(g, range = 48) {
  if (g.room || g.p.boat || g.p.deck || !linesOpen(g)) return
  return phones.find(
    ({ start }) => Math.hypot(start.x - g.p.x, start.y - g.p.y) < range,
  )
}
