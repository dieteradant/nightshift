import { nowPlaying, studio, tuned } from './dial.js'
import { mix } from './mix.js'
import { sameLevel } from './access.js'

// A parked car still sounds faintly through its doors. Only the last
// vehicle the player left can be heard, and only on the same road level.
export function reception(g) {
  const p = g.p
  if (g.room || p.boat || g.ferry) return null
  const car = p.onFoot ? g.parked.at(-1) : p
  if (!car || car.damage >= 100 || !sameLevel(p, car)) return null
  const gap = Math.hypot(car.x - p.x, car.y - p.y)
  if (gap >= 135) return null
  return {
    id: tuned(g.radio, car.style),
    gain: p.onFoot
      ? 0.44 * (1 - gap / 135) ** 2
      : car.beacon || g.heat
        ? 0.52
        : 1,
    outside: !!p.onFoot,
    pan: (car.x - p.x) / 135,
  }
}

let embedded
async function audioBytes(file) {
  const tag = document.getElementById('broadcasts')
  if (tag) embedded ??= JSON.parse(tag.textContent)
  const result = await fetch(embedded?.[file] ?? './' + file)
  if (!result.ok) throw Error('Missing radio track')
  return result.arrayBuffer()
}

export class Receiver {
  constructor(ctx, load = audioBytes, output = ctx.destination) {
    this.ctx = ctx
    this.load = load
    this.volume = ctx.createGain()
    this.volume.gain.value = 0
    this.filter = ctx.createBiquadFilter()
    this.pan = ctx.createStereoPanner()
    this.volume.connect(this.filter).connect(this.pan).connect(output)
    this.playing = null
    this.upcoming = null
    this.failed = null
  }
  // The audio clock runs independently of the renderer. Switching stations
  // joins the live song at the elapsed offset, even after getting out.
  tune(song, when, offset) {
    const ctx = this.ctx
    const channel = { song, fade: ctx.createGain() }
    channel.fade.connect(this.volume)
    this.load(song.file)
      .then((bytes) => (channel.cancelled ? null : ctx.decodeAudioData(bytes)))
      .then((buffer) => {
        if (channel.cancelled) return
        const start = Math.max(ctx.currentTime + 0.012, when)
        const seek = offset + start - when
        if (seek >= buffer.duration) return
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.connect(channel.fade)
        channel.fade.gain.setValueAtTime(0, start)
        channel.fade.gain.linearRampToValueAtTime(1, start + 0.06)
        src.start(start, seek)
        channel.src = src
      })
      .catch(() => {
        if (!channel.cancelled) this.failed = song
      })
    return channel
  }
  stop(channel) {
    if (!channel) return
    channel.cancelled = true
    if (!channel.src) return
    const t = this.ctx.currentTime
    channel.fade.gain.cancelScheduledValues(t)
    channel.fade.gain.setTargetAtTime(0, t, 0.024)
    channel.src.stop(t + 0.13)
  }
  update(signal, card) {
    const t = this.ctx.currentTime
    const active = signal && !card.muted
    const id = active ? signal.id : null
    const voice = id === studio
    if (voice && !this.stems) this.stems = mix(this.ctx, this.volume)
    this.stems?.(voice ? card.best.filter(Boolean).length : 0)
    const target = active
      ? signal.gain * [0, 0.42, 0.7, 1][card.volume ?? 2] * (voice ? 1 : 0.27)
      : 0
    this.volume.gain.setTargetAtTime(target, t, 0.04)
    this.pan.pan.setTargetAtTime(signal?.pan ?? 0, t, 0.05)
    this.filter.frequency.setTargetAtTime(
      signal?.outside ? 780 : 15500,
      t,
      0.06,
    )
    if (id == null || voice) {
      this.stop(this.playing)
      this.stop(this.upcoming)
      this.playing = this.upcoming = this.failed = null
      return
    }
    const { song, offset } = nowPlaying(id, t)
    if (song !== this.playing?.song) {
      this.stop(this.playing)
      if (this.upcoming?.song === song) this.playing = this.upcoming
      else {
        this.stop(this.upcoming)
        this.failed = null
        this.playing = this.tune(song, t, offset)
      }
      this.upcoming = null
    }
    // Start the next record on the audio thread, before the next video
    // frame. Keep at most the current and upcoming masters in memory.
    const remaining = song.length - offset
    if (remaining < 3 && !this.upcoming) {
      const next = nowPlaying(id, t + remaining + 0.001).song
      this.upcoming = this.tune(next, t + remaining, 0)
    }
  }
}
