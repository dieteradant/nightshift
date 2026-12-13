import { railStep } from './rail.js'
import { stations } from './places.js'
export function openRoom(place) {
  const station = place.kind === 'station'
  const furniture = []
  function add(type, x, y, w, h) {
    furniture.push({ type, x, y, w, h })
  }
  if (place.kind === 'garage') {
    add('bench', -244, -137, 488, 23)
    add('cabinet', -244, 86, 74, 46)
    add('cabinet', 170, 86, 74, 46)
  } else if (station) {
    for (const x of [-192, 82]) add('bench', x, -12, 110, 24)
    for (const x of [-217, -65, 65, 217]) add('post', x - 6, -63, 12, 12)
    for (const x of [-200, 142]) add('machine', x, 92, 58, 27)
  } else {
    const k = place.kind
    if (k === 'gallery') {
      for (const x of [-150, 100])
        for (const y of [-61, 36]) add('art', x, y, 50, 45)
      add('bench', -34, -4, 68, 17)
    } else if (k === 'records') {
      for (const x of [-190, -113, 75, 148]) add('crate', x, -55, 40, 120)
      add('counter', -79, -119, 158, 30)
    } else if (k === 'hotel') {
      add('counter', -125, -119, 250, 33)
      for (const x of [-189, 97]) {
        add('sofa', x, 48, 92, 27)
        add('table', x + 26, -6, 39, 29)
      }
      add('piano', -202, -81, 54, 38)
    } else {
      add('counter', -214, -116, 244, 36)
      for (let x = -201; x < 25; x += 39) add('stool', x, -65, 16, 16)
      if (k === 'club') add('piano', 117, -108, 82, 57)
      else add('booth', 100, -112, 96, 60)
      for (const x of [-195, 103])
        for (const y of [-15, 64]) add('booth', x, y, 93, 55)
    }
    for (const x of [-241, 214])
      for (const y of [-132, 105]) add('plant', x, y, 27, 27)
  }
  return {
    place,
    station,
    furniture,
    actor: { x: 0, y: 106, a: 0, stride: 0, speed: 0 },
    elapsed: 0,
  }
}
export function board(game, index) {
  const room = game.room
  if (
    !room?.station ||
    room.to ||
    !stations[index] ||
    room.place === stations[index]
  )
    return
  room.to = stations[index]
  room.elapsed = 0
  game.onEvent('button')
}
export function stepRoom(game, dt, keys) {
  const room = game.room
  room.elapsed += dt
  if (room.local) return railStep(game, dt, keys)
  if (room.to) {
    if (room.elapsed >= 3.25) {
      const to = room.to
      game.room = openRoom(to)
      game.excursion = game.returnPoint ? to.name : null
      game.arriving = true
      game.nextStream = 0
      game.room.actor.y = -43
      game.room.actor.a = Math.PI
      Object.assign(game.p, { x: to.x, y: to.y, a: to.a })
      game.onEvent('checkpoint', to.name)
    }
    return
  }
  const a = room.actor
  const dx = Number(keys.has('right')) - Number(keys.has('left'))
  const dy = Number(keys.has('down')) - Number(keys.has('up'))
  const len = Math.hypot(dx, dy)
  a.sprint = keys.has('boost')
  a.speed = 0
  if (!len) return
  a.a = Math.atan2(dx, -dy)
  const step = (dt * (a.sprint ? 103 : 60)) / len
  for (const [axis, d] of [
    ['x', dx],
    ['y', dy],
  ]) {
    const q = { ...a }
    q[axis] += d * step
    if (q.y >= 142 && Math.abs(q.x) < 33) {
      game.useCar()
      return
    }
    if (Math.abs(q.x) > 244 || q.y < (room.station ? -67 : -135) || q.y > 142)
      continue
    if (
      room.furniture.some(
        (f) =>
          q.x > f.x - 7 &&
          q.x < f.x + f.w + 7 &&
          q.y > f.y - 7 &&
          q.y < f.y + f.h + 7,
      )
    )
      continue
    a[axis] = q[axis]
    a.speed += Math.abs(d * step) / dt
  }
  a.stride += a.speed * dt
}
