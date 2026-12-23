import { Receiver } from './receiver.js'
import { specs } from './models.js'
import { settings } from './settings.js'
import { slip } from './particles.js'
export class Sound {
  enabled = false
  toggle() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      // Everything shares one level and a limiter for crowded moments.
      this.out = ctx.createGain()
      this.out.gain.value = settings.volume
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -14
      limiter.ratio.value = 6
      this.out.connect(limiter).connect(ctx.destination)
      this.receiver = new Receiver(ctx, undefined, this.out)
      this.volume = ctx.createGain()
      this.volume.gain.value = 0
      this.volume.connect(this.out)
      this.motor = ctx.createOscillator()
      this.motor.type = 'sawtooth'
      this.filter = ctx.createBiquadFilter()
      this.motor.connect(this.filter).connect(this.volume)
      this.motor.start()
      // A quieter square an octave down gives the engine some body.
      this.rumble = ctx.createOscillator()
      this.rumble.type = 'square'
      const body = ctx.createGain()
      body.gain.value = 0.38
      this.rumble.connect(body).connect(this.filter)
      this.rumble.start()
      const voice = (wave, f) => {
        const source = ctx.createOscillator(),
          gain = ctx.createGain(),
          pan = ctx.createStereoPanner()
        source.type = wave
        source.frequency.value = f
        gain.gain.value = 0
        source.connect(gain).connect(pan).connect(this.out)
        source.start()
        return { source, gain, pan }
      }
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1
      this.noise = noise
      const water = ctx.createBufferSource()
      water.buffer = noise
      water.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 2100
      this.hose = { gain: ctx.createGain(), pan: ctx.createStereoPanner() }
      this.hose.gain.gain.value = 0
      water
        .connect(band)
        .connect(this.hose.gain)
        .connect(this.hose.pan)
        .connect(this.out)
      water.start()
      const bed = (type, frequency, q = 0.7) => {
        const source = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          gain = ctx.createGain()
        source.buffer = noise
        source.loop = true
        source.playbackRate.value = 0.8 + Math.random() * 0.35
        filter.type = type
        filter.frequency.value = frequency
        filter.Q.value = q
        gain.gain.value = 0
        source.connect(filter).connect(gain).connect(this.out)
        source.start(0, Math.random())
        return { filter, gain }
      }
      this.skid = bed('bandpass', 980, 5)
      this.wind = bed('lowpass', 420)
      this.nitro = bed('bandpass', 2700, 0.9)
      this.city = bed('lowpass', 190)
      this.rain = bed('highpass', 2300)
      this.drips = bed('bandpass', 900, 0.5)
      this.medical = voice('sine', 750)
      this.siren = voice('triangle', 660)
      this.bell = [voice('sine', 440), voice('sine', 480)]
      this.rotor = voice('triangle', 79)
      this.wheels = voice('triangle', 55)
      this.rails = voice('sine', 147)
    }
    this.ctx.resume()
    this.enabled = !this.enabled
    this.event('button')
  }
  update(
    p,
    paused,
    police = [],
    air = null,
    clock = 0,
    responders = [],
    streams = [],
    phone,
    ferry = false,
    rail = null,
  ) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const nearest = police.reduce(
      (best, c) =>
        !best ||
        Math.hypot(p.x - c.x, p.y - c.y) <
          Math.hypot(p.x - best.x, p.y - best.y)
          ? c
          : best,
      null,
    )
    const mix = (voice, unit, level) => {
      const volume =
        !this.enabled || paused || !unit
          ? 0
          : level *
            Math.max(0, 1 - Math.hypot(p.x - unit.x, p.y - unit.y) / 1000)
      voice.gain.gain.setTargetAtTime(volume, t, 0.07)
      if (unit)
        voice.pan.pan.setTargetAtTime(
          Math.max(-1, Math.min(1, (unit.x - p.x) / 400)),
          t,
          0.09,
        )
    }
    const beat = clock % 3.6
    const ringing = beat < 0.41 || (beat > 0.61 && beat < 1.04)
    for (const tone of this.bell) mix(tone, ringing && phone, 0.023)
    mix(this.hose, streams[0]?.target, 0.085)
    mix(this.siren, nearest, nearest?.officer ? 0.014 : 0.036)
    this.siren.source.frequency.setTargetAtTime(
      735 + 235 * Math.sin(clock * 4.8),
      t,
      0.04,
    )
    const emergency = p.beacon
      ? p
      : responders.reduce(
          (best, c) =>
            !best ||
            Math.hypot(p.x - c.x, p.y - c.y) <
              Math.hypot(p.x - best.x, p.y - best.y)
              ? c
              : best,
          null,
        )
    mix(this.medical, emergency, emergency?.speed > 18 ? 0.029 : 0.006)
    this.medical.source.frequency.setTargetAtTime(
      emergency?.style === 14
        ? 595 + 190 * Math.sin(clock * 4.5)
        : 810 + 265 * Math.sin(clock * 7.7),
      t,
      0.036,
    )
    mix(this.rotor, air, 0.048)
    this.rotor.source.frequency.setTargetAtTime(
      78 + 18 * Math.sin(clock * 45),
      t,
      0.012,
    )
    const pace = rail || 0
    const clack = Math.sin(clock * 20) ** 12
    mix(this.wheels, pace && p, pace * (0.039 + clack * 0.02))
    mix(this.rails, pace && p, 0.009 * pace)
    this.wheels.source.frequency.setTargetAtTime(38 + pace * 29, t, 0.1)
    this.rails.source.frequency.setTargetAtTime(92 + pace * 114, t, 0.1)
    const rpm = ferry ? 12 + p.speed * 0.11 : (p.speed % 115) + p.speed * 0.18
    const level = (voice, value) =>
      voice.gain.gain.setTargetAtTime(
        this.enabled && !paused ? value : 0,
        t,
        0.07,
      )
    const driving = !p.onFoot && !p.boat && rail == null,
      indoors = rail != null || this.indoors
    const slide =
      driving && !p.air && p.speed > 55
        ? Math.min(1, Math.max(0, slip(p) - 38) / 110)
        : 0
    const damp = 1 - 0.55 * (this.sky?.wet ?? 0)
    level(this.skid, slide * 0.15 * damp)
    this.skid.filter.frequency.setTargetAtTime(760 + p.speed * 1.1, t, 0.05)
    level(this.wind, p.onFoot ? 0 : Math.min(1, p.speed / 520) ** 2 * 0.17)
    level(this.nitro, driving && p.boosting ? 0.045 : 0)
    level(this.city, indoors ? 0.012 : 0.055)
    const pour = (this.sky?.rain ?? 0) * (indoors ? 0.12 : 1)
    level(this.rain, pour * 0.024)
    level(this.drips, pour * (driving ? 0.034 : 0.018))
    this.rumble.frequency.setTargetAtTime(
      (39 + rpm * 0.56) * 0.5 * (p.boat ? 1 : specs(p).power ** 0.7),
      t,
      0.06,
    )
    this.motor.frequency.setTargetAtTime(
      (39 + rpm * 0.56) * (p.boat ? 1 : specs(p).power ** 0.7),
      t,
      0.06,
    )
    this.filter.frequency.setTargetAtTime(
      115 + rpm * 2.7 + (p.boosting ? 260 : 0),
      t,
      0.08,
    )
    this.volume.gain.setTargetAtTime(
      paused || p.onFoot || p.damage >= 100 || !this.enabled
        ? 0
        : 0.047 + p.speed * 0.00014,
      t,
      0.045,
    )
  }
  setVolume() {
    this.out?.gain.setTargetAtTime(settings.volume, this.ctx.currentTime, 0.03)
  }
  // Sheet metal: a filtered burst with a low thud, scaled by the impact.
  crash(force) {
    const ctx = this.ctx,
      t = ctx.currentTime
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = this.noise
    source.playbackRate.value = 0.7 + Math.random() * 0.5
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1200 + 3600 * force, t)
    filter.frequency.exponentialRampToValueAtTime(240, t + 0.16 + 0.3 * force)
    gain.gain.setValueAtTime(0.07 + 0.26 * force, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2 + 0.4 * force)
    source.connect(filter).connect(gain).connect(this.out)
    source.start(t, Math.random() * 0.4)
    source.stop(t + 0.65)
  }
  event(event, detail) {
    if (!this.enabled) return
    const ctx = this.ctx
    if (event === 'hit' && detail > 0) this.crash(Math.min(1, detail / 8))
    if (event === 'flare') {
      const t = ctx.currentTime,
        noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        level = ctx.createGain()
      noise.buffer = this.noise
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(4600, t)
      filter.frequency.exponentialRampToValueAtTime(160, t + 0.75)
      level.gain.setValueAtTime(0.42, t)
      level.gain.exponentialRampToValueAtTime(0.0001, t + 0.95)
      noise.connect(filter).connect(level).connect(this.out)
      noise.start()
      const low = ctx.createOscillator(),
        gain = ctx.createGain()
      low.frequency.setValueAtTime(138, t)
      low.frequency.exponentialRampToValueAtTime(31, t + 0.42)
      gain.gain.setValueAtTime(0.24, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.75)
      low.connect(gain).connect(this.out)
      low.start()
      low.stop(t + 0.76)
      return
    }
    if (event === 'horn' || event === 'ship' || event === 'trafficHorn') {
      const ship = event === 'ship',
        traffic = event === 'trafficHorn',
        length = traffic ? 0.23 : ship ? 0.86 : 0.4
      const volume = traffic ? 0.028 : 0.065
      let output = this.out
      if (traffic) {
        output = ctx.createStereoPanner()
        output.pan.value = detail.pan
        output.connect(this.out)
      }
      const root = traffic ? detail.pitch : 365
      for (const hz of ship
        ? [132, 165]
        : [root, traffic ? root * 1.25 : 461]) {
        const source = ctx.createOscillator(),
          gain = ctx.createGain(),
          t = ctx.currentTime
        source.type = 'triangle'
        source.frequency.setValueAtTime(hz * 0.96, t)
        source.frequency.linearRampToValueAtTime(hz, t + 0.028)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(volume, t + 0.018)
        gain.gain.setValueAtTime(volume, t + length * 0.7)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
        source.connect(gain).connect(output)
        source.start()
        source.stop(t + length + 0.02)
      }
      return
    }
    const notes = {
      door: [95, 57],
      rail: [784, 587],
      brakeCue: [698, 988],
      incident: [624, 494, 880],
      power: [330, 554, 830, 1109],
      powerDown: [415, 277],
      punch: [89, 54],
      combo: [119, 65, 41],
      block: [170, 139],
      dodge: [270, 485],
      salvage: [114, 72, 48, 42, 38, 57, 330, 494, 660],
      service: [220, 330, 440],
      hit: [64],
      close: [660, 990],
      heat: [72, 210, 164],
      busted: [220, 165, 110],
      delivery: [440, 554, 660, 880],
      button: [594],
    }[event] || [523, 784]
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(),
        gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.095
      o.type = f < 100 ? 'triangle' : 'sine'
      o.frequency.value = f
      gain.gain.value = 0.12
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46)
      o.connect(gain).connect(this.out)
      o.start(t)
      o.stop(t + 0.5)
    })
  }
}
