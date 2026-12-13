import assert from 'node:assert/strict'
import { Game, dist } from '../src/game.js'
import { districts } from '../src/turf.js'
import { begin, profile, settle } from '../src/dispatch.js'
import { snapshot, recover } from '../src/checkpoint.js'

const career = profile()
const job = new Game()
assert.ok(begin(job, career, 0))
const drive = new Set(['up', 'boost'])
for (let i = 0; i < 9600 && !job.contract.result; i++) job.step(1 / 90, drive)
assert.ok(job.contract.result?.success)
settle(career, job.contract)
assert.equal(career.trust[0], 2)
const resume = (g) =>
  recover(JSON.parse(JSON.stringify(snapshot(g, null, career)))).game
let g = resume(new Game())
g.visitCity({ ...districts[1].pit, name: districts[1].name })
function run(n, ...input) {
  const keys = new Set(input)
  for (let i = 0; i < n; i++) g.step(1 / 90, keys)
}
g.useCar()
assert.ok(g.callBackup())
run(100)
assert.ok(g.partner.onFoot)
assert.ok(dist(g.partner, g.p) < 32)
g.useCar()
run(150)
assert.ok(g.partner.riding)
const start = { ...g.p }
run(100, 'up')
g = resume(g)
assert.ok(g.partner.riding)
assert.ok(dist(g.p, start) > 45)
assert.equal(dist(g.p, g.partner), 0)
g.useCar()
run(170)
assert.ok(g.p.onFoot && g.partner.onFoot)
run(120, 'up', 'boost')
run(80)
assert.ok(dist(g.partner, g.p) < 30)
assert.ok(g.callBackup())
assert.equal(resume(g).partner, null)
console.log(
  job.contract.job.name,
  '→',
  districts[1].name,
  '· Recruit, board, drive, reload, exit, sprint and dismiss passed',
)
