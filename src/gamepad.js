import { settings } from './settings.js'

// Standard-mapping controllers. Driving and walking go through the same key
// set as the keyboard. One-shot buttons reuse the keyboard shortcuts, so
// every menu, mission and mode keeps a single set of rules.
const dead = 0.16
export function axis(v = 0) {
  const size = Math.abs(v)
  return size < dead ? 0 : (Math.sign(v) * (size - dead)) / (1 - dead)
}
const held = (pad, i) =>
  !!pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.35)

// Translate a controller to held controls. On foot and in boats the stick
// becomes four directions. In a car it steers in proportion.
export function controls(pad, analog) {
  const x = axis(pad.axes[0]),
    y = axis(pad.axes[1])
  const down = new Set()
  if (held(pad, 7)) down.add('up')
  if (held(pad, 6)) down.add('down')
  if (held(pad, 0)) down.add('boost')
  if (held(pad, 2)) down.add('brake')
  if (!analog) {
    const reach = Math.max(Math.abs(x), Math.abs(y))
    if (reach > 0.25) {
      if (Math.abs(x) > reach * 0.4) down.add(x < 0 ? 'left' : 'right')
      if (Math.abs(y) > reach * 0.4) down.add(y < 0 ? 'up' : 'down')
    }
  }
  // Ease the center of the stick for small corrections at speed.
  return { down, steer: analog ? Math.sign(x) * Math.abs(x) ** 1.5 : 0 }
}
export const shortcuts = {
  1: 'KeyY',
  3: 'KeyF',
  4: 'KeyX',
  5: 'KeyQ',
  8: 'Tab',
  9: 'Escape',
  10: 'KeyL',
  11: 'KeyZ',
  12: 'KeyJ',
  13: 'KeyH',
  14: 'BracketLeft',
  15: 'BracketRight',
}
export const labels = {
  F: 'Y',
  Y: 'B',
  X: 'LB',
  Q: 'RB',
  Z: 'R3',
  L: 'L3',
  J: 'D-pad ↑',
  H: 'D-pad ↓',
  Tab: 'View',
  WASD: 'LS · RT',
  Shift: 'A',
  Space: 'X',
}
export class Pads {
  constructor() {
    this.last = new Map()
    this.sent = new Map()
    this.active = false
  }
  list() {
    const pads = globalThis.navigator?.getGamepads?.() || []
    return [...pads].filter((p) => p?.connected && p.mapping === 'standard')
  }
  // Button indexes that went down since the previous poll.
  pressed(pad) {
    const before = this.last.get(pad.index)
    const now = pad.buttons.map((_, i) => held(pad, i))
    // The left stick also moves through menus.
    const y = axis(pad.axes[1]),
      x = axis(pad.axes[0])
    now[17] = y < -0.5
    now[18] = y > 0.5
    now[19] = x < -0.5
    now[20] = x > 0.5
    this.last.set(pad.index, now)
    const edges = before
      ? now.flatMap((v, i) => (v && !before[i] ? [i] : []))
      : []
    if (edges.length) this.active = true
    return edges
  }
  // Only release what this controller pressed, never a key that is held.
  drive(slot, pad, keys, analog, press = (k) => keys.add(k)) {
    const { down, steer } = pad
      ? controls(pad, analog)
      : { down: new Set(), steer: 0 }
    const before = this.sent.get(slot) ?? new Set()
    for (const k of before) if (!down.has(k)) keys.delete(k)
    for (const k of down)
      if (!before.has(k)) press(k)
      else keys.add(k)
    keys.steer = steer
    this.sent.set(slot, down)
  }
  rumble(strong, weak, duration) {
    if (!settings.rumble || !this.active) return
    for (const pad of this.list())
      pad.vibrationActuator
        ?.playEffect?.('dual-rumble', {
          duration,
          strongMagnitude: Math.min(1, strong),
          weakMagnitude: Math.min(1, weak),
        })
        ?.catch?.(() => {})
  }
}

// Move focus through whichever menu is on top.
const usable =
  'button:not(:disabled), a[href], select:not(:disabled), input:not(:disabled)'
export function openMenu() {
  const dialogs = [...document.querySelectorAll('dialog[open]')]
  if (dialogs.length) return dialogs.at(-1)
  for (const id of ['dispatch', 'menu']) {
    const el = document.getElementById(id)
    if (el && !el.hidden) return el
  }
  return null
}
export function navigate(root, button) {
  const items = [...root.querySelectorAll(usable)].filter(
    (el) =>
      el.offsetParent && !el.closest('[inert]') && el.tagName !== 'SELECT',
  )
  const current = items.includes(document.activeElement)
    ? document.activeElement
    : null
  if (button === 0) return void (current ?? items[0])?.click()
  const dir = {
    12: [0, -1],
    17: [0, -1],
    13: [0, 1],
    18: [0, 1],
    14: [-1, 0],
    19: [-1, 0],
    15: [1, 0],
    20: [1, 0],
  }[button]
  if (!dir || !items.length) return
  let next = current ? null : items[0]
  if (current) {
    const from = current.getBoundingClientRect()
    let best = Infinity
    for (const el of items) {
      if (el === current) continue
      const to = el.getBoundingClientRect()
      const dx = to.x + to.width / 2 - from.x - from.width / 2,
        dy = to.y + to.height / 2 - from.y - from.height / 2
      const ahead = dx * dir[0] + dy * dir[1],
        side = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0])
      if (ahead < 6) continue
      const cost = ahead + side * 1.8
      if (cost < best) {
        best = cost
        next = el
      }
    }
  }
  next?.focus()
  next?.scrollIntoView({ block: 'nearest' })
}
