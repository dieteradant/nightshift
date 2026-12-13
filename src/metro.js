// Distances are compressed game metres. The same profile is used in
// either direction, including when a passenger takes over in car 3.
const lengths = [
  [290, 320, 380, 270, 300, 340, 355],
  [355, 310, 255, 395, 260, 295],
  [240, 265, 280, 365, 255, 240],
]
export const spanOf = (r) => lengths[r.line][Math.min(r.index, r.index + r.dir)]
export const stopsServed = (c) =>
  c.served + (c.served === 1 ? ' stop' : ' stops')
export const limit = 20
const throttle = 4.5,
  brake = 4,
  zone = 6
export const stoppingDistance = (speed) => speed ** 2 / (2 * brake)
export function cab(r, fraction = 0, speed = 0) {
  return {
    position: fraction * spanOf(r),
    speed,
    assist: 0,
    auto: false,
    started: fraction > 0,
    served: 0,
    earnings: 0,
    miss: false,
  }
}
export const canTakeOver = (room) => {
  const r = room?.local
  return !!(
    r &&
    !r.cab &&
    r.phase === 'ride' &&
    !r.parcel &&
    room.actor.x >= 552
  )
}
export function approach(room) {
  const r = room.local,
    c = r.cab
  const stop = r.phase === 'stop'
  const gap = stop ? 0 : spanOf(r) - c.position
  const aligned = !stop && Math.abs(gap) <= zone && c.speed === 0
  const offset = gap - stoppingDistance(Math.max(0, c.speed))
  const cue = offset <= 14 && gap > 0 && c.speed > 0
  const due = stop ? 0 : spanOf(r) / limit + 9 - room.elapsed
  return { gap, aligned, cue, offset, due, stop }
}
export function cabCommand(room) {
  const c = room.local.cab
  const { gap, aligned, cue, offset, stop } = approach(room)
  if (stop) return 'Doors open'
  if (c.auto) return 'Returning to platform'
  if (aligned) return 'Open doors'
  if (c.speed < 0) return 'Reversing'
  if (c.assist) return 'Hold brake'
  if (gap < -zone) return c.speed ? 'Brake now' : 'Hold brake to reverse'
  if (cue || gap <= zone || offset < 0) return 'Brake now'
  if (!c.speed) return gap < 20 ? 'Ease forward' : 'Accelerate'
  if (c.speed === limit) return 'Brake in green band'
  return 'Approaching'
}
// A sustained brake inside the indicated window trims the stopping
// distance. Outside it the player can coast, brake early, or overshoot.
export function driveCab(room, dt, keys) {
  const r = room.local,
    c = r.cab
  const length = spanOf(r)
  const { gap, aligned, offset } = approach(room)
  const slow = keys.has('down') || keys.has('brake')
  if (!c.started && !keys.has('up') && !c.auto) {
    room.elapsed = 0
    return false
  }
  c.started = true
  if (aligned && c.auto) return true
  const decelerate = c.auto ? gap <= zone || offset <= 1 : slow
  const accelerate = c.auto ? !decelerate : keys.has('up')
  const v = c.speed
  if (!decelerate) c.assist = 0
  if (v < 0 || (!v && gap < -zone && decelerate)) {
    // Back up at walking speed after a missed stop.
    c.speed = decelerate
      ? Math.max(-5, v - 3 * dt)
      : Math.min(0, v + brake * dt)
  } else if (decelerate) {
    if (!c.assist && v > 3 && gap > 0 && offset >= -10 && offset <= 14) {
      // Blend assistance with the accuracy of the player's timing.
      const trim = Math.max(
        2.6,
        Math.min(6, (v * v) / (2 * (gap - 0.25 * offset))),
      )
      c.assist = trim
    }
    c.speed = Math.max(0, v - (c.assist || brake) * dt)
  } else if (accelerate) {
    c.speed = Math.min(limit, v + throttle * dt)
  } else c.speed = Math.max(0, v - 0.55 * dt)
  // Runout beyond the platform brings an overrun to a gradual stop.
  if (c.speed > 0 && gap < 0) {
    const roomLeft = Math.max(0, 45 + gap)
    const maxSpeed = Math.sqrt(12 * roomLeft + (3 * dt) ** 2) - 3 * dt
    c.speed = Math.min(c.speed, Math.max(0, maxSpeed))
  }
  c.position += (v + c.speed) * 0.5 * dt
  if (!c.speed) c.assist = 0
  if (c.position > length + zone) c.miss = true
  if (c.position >= length + 45 - 1e-5 || (v < 0 && c.position <= length)) {
    c.position = v < 0 ? length : length + 45
    c.speed = c.assist = 0
  }
  return false
}
export function fare(room, terminal) {
  const { cab: c } = room.local
  const { due, gap } = approach(room)
  const precision = !c.miss && Math.abs(gap) <= 2
  const pay =
    120 +
    (precision ? 65 : 0) +
    (due >= 0 ? 45 : 0) +
    (terminal && c.served >= 2 ? 300 : 0)
  c.served++
  c.earnings += pay
  return { pay, precision }
}
export function checkCab(r, check) {
  const c = r.cab,
    n = (r.index - r.origin) * r.dir,
    stop = r.phase === 'stop'
  check(
    c &&
      r.parcel === 0 &&
      [c.started, c.auto, c.miss].every((v) => typeof v === 'boolean') &&
      [c.speed, c.position, c.assist].every(Number.isFinite) &&
      c.position >= (n ? -zone : 0) &&
      c.position <= (stop ? zone : spanOf(r) + 45) &&
      c.speed >= -5 &&
      c.speed <= limit &&
      (c.assist === 0 || (c.speed > 0 && c.assist >= 2.6 && c.assist <= 6)) &&
      (c.speed >= 0 || (!stop && c.position >= spanOf(r))) &&
      (c.started ||
        (Math.abs(c.position) <= (n ? zone : 0) && !c.speed && !c.miss)) &&
      (!c.auto || r.exit === r.index + (stop ? 0 : r.dir)) &&
      (c.position <= (stop ? zone : spanOf(r) + zone) || c.miss) &&
      (!stop || (!c.started && !c.speed && !c.assist)) &&
      Number.isInteger(c.served) &&
      c.served >= 0 &&
      c.served <= n - r.done &&
      Number.isInteger(c.earnings) &&
      c.earnings >= c.served * 120 &&
      c.earnings <=
        c.served * 230 + (stop && c.served >= 3 && spanOf(r) == null ? 300 : 0),
  )
}
