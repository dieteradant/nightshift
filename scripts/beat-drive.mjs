import { Game } from '../src/game.js'
import { snapshot, recover } from '../src/checkpoint.js'
import { profile } from '../src/dispatch.js'
import { canSwitch } from '../src/search.js'
import assert from 'node:assert/strict'

// Set up a second car on Fifth Avenue, then use ordinary driving,
// walking and vehicle entry controls in live traffic to lose the patrol.
const idle = new Set(),
  fast = new Set(['up', 'boost']),
  brake = new Set(['brake']),
  left = new Set(['left'])
let g = new Game()
g.relocate({ x: 4800, y: 4510, a: 0 }, false)
g.parked.push({
  x: 4752,
  y: 3050,
  a: 0,
  speed: 0,
  parked: true,
  style: 3,
  damage: 0,
  fuel: 100,
})
g.alertPolice()
let changed = false,
  exited = false,
  restored = false
for (let n = 0; n < 900 && g.heat; n++) {
  const p = g.p
  if (!exited && p.y < 3275 && p.speed < 12) {
    g.useCar()
    assert.ok(p.onFoot)
    exited = true
  }
  if (p.onFoot && canSwitch(g, g.targetCar)) {
    g.useCar()
    changed = !!g.search?.switchUntil
    assert.equal(g.p.style, 3)
  }
  if (changed && !restored && g.clock + 1 > g.search?.switchUntil) {
    const expiry = g.search.switchUntil
    g = recover(JSON.parse(JSON.stringify(snapshot(g, null, profile())))).game
    assert.equal(g.search.switchUntil, expiry)
    restored = true
  }
  g.step(1 / 90, changed ? idle : exited ? left : p.y < 3275 ? brake : fast)
}
assert.ok(exited && restored && changed)
assert.ok(!g.heat && !g.resetUntil && !g.p.onFoot && !g.police.length)
assert.ok(g.parked.some((c) => c.style === 9))
console.log(
  'Switched from Relay to Vela, reloaded mid-switch, escaped in',
  g.clock.toFixed(1),
  's',
)
