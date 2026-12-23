// Lower the render resolution only when the device is struggling, and put
// it back if fewer pixels turn out not to help (a capped display, say).
const steps = [1, 0.82, 0.67, 0.55]
export class Quality {
  constructor() {
    this.reset()
  }
  reset() {
    this.level = 0
    this.frames = this.total = 0
    this.before = null
    this.settled = false
    this.skip = 45
  }
  scale(mode) {
    return mode === 'high' ? 1 : mode === 'low' ? steps[2] : steps[this.level]
  }
  // Shadows and bloom go before the picture gets noticeably soft.
  effects(mode) {
    return mode === 'high' || (mode === 'auto' && this.level < 2)
  }
  // Takes the unclamped time between two displayed frames, in seconds.
  sample(dt, mode) {
    if (mode !== 'auto' || this.settled || dt > 0.25) return
    if (this.skip > 0) return void this.skip--
    this.total += dt
    if (++this.frames < 90) return
    const average = this.total / this.frames
    this.frames = this.total = 0
    if (this.before && average > this.before * 0.93) {
      this.level = Math.max(0, this.level - 1)
      this.settled = true
      return
    }
    this.before = null
    if (average < 1 / 46 || this.level === steps.length - 1) return
    this.before = average
    this.level++
    this.skip = 20
  }
}
