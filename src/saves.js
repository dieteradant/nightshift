import { snapshot, recover } from './checkpoint.js'
import { profile } from './dispatch.js'

const auto = 'nightshift.career.1'
const key = (slot) => (slot ? 'nightshift.slot.1.' + slot : auto)

export class Saves {
  constructor(storage) {
    this.storage = storage
    this.career = profile()
    this.available = !!storage
    this.last = 0
  }
  // Compare against the last state seen by this tab. A background page
  // closing late must not roll back a newer run in another tab.
  claim() {
    try {
      this.previous = this.storage.getItem(auto)
      this.conflict = false
    } catch {
      this.available = false
    }
  }
  read(slot = 0) {
    try {
      if (!this.storage) return null
      const raw = this.storage.getItem(key(slot))
      if (!slot) this.previous = raw
      const data = JSON.parse(raw)
      if (!slot) {
        Object.assign(this.career, profile(data))
        if (!data?.world) return null // earlier career-only saves
      }
      if (!data) return null
      const restored = recover(data)
      return { ...restored, saved: data.saved }
    } catch {
      return { invalid: true }
    }
  }
  write(game, shift, slot = 0) {
    try {
      // An untouched title screen shouldn't interrupt the next launch.
      const active = game.contract?.result ? shift : game
      const data =
        slot ||
        active?.playing ||
        active?.contract ||
        active?.findBay ||
        active?.vitals.track ||
        active?.p.onFoot
          ? snapshot(game, shift, this.career)
          : profile(this.career)
      if (
        !slot &&
        this.previous !== undefined &&
        this.storage.getItem(auto) !== this.previous
      ) {
        this.conflict = true
        this.available = false
        return false
      }
      const raw = JSON.stringify(data)
      this.storage.setItem(key(slot), raw)
      if (!slot) this.previous = raw
      if (!slot) {
        this.available = true
        this.last = data.saved || 0
      }
      return true
    } catch {
      if (!slot) this.available = false
      return false
    }
  }
}
let storage
try {
  storage = globalThis.localStorage
} catch {}
export const saves = new Saves(storage)
export const career = saves.career
