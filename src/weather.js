import { settings } from './settings.js'

// Showers follow a fixed timetable. Rain only changes light and sound, so
// job timers, traffic and ghost runs play out the same on wet streets.
const cycle = 540
const showers = [
  [95, 245, 1],
  [380, 470, 0.55],
]
const ease = (t) => {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}
export function forecast(time) {
  const t = time % cycle
  let rain = 0
  for (const [from, to, strength] of showers)
    rain = Math.max(
      rain,
      strength * Math.min(ease((t - from) / 18), ease((to - t) / 22)),
    )
  return rain
}
export class Weather {
  time = 0
  rain = 0
  wet = 0
  constructor(mode = settings.weather) {
    if (mode === 'rain') this.rain = this.wet = 1
  }
  update(dt, mode = settings.weather) {
    this.time += dt
    const target =
      mode === 'rain' ? 1 : mode === 'clear' ? 0 : forecast(this.time)
    this.rain += (target - this.rain) * (1 - Math.exp(-dt * 0.9))
    if (this.rain < 0.004 && !target) this.rain = 0
    // Asphalt soaks quickly and takes about a minute to dry.
    const rate = this.rain > this.wet ? 0.16 : 0.035
    this.wet +=
      (Math.min(1, this.rain * 1.35) - this.wet) * (1 - Math.exp(-dt * rate))
    if (this.wet < 0.01 && !this.rain) this.wet = 0
  }
}
export const weather = new Weather()
