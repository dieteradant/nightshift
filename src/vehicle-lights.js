import { random } from './random.js'

function buffer(width, height) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')
}

// Two broad cones with narrow specular streaks stretching away from the lamps.
function lamps(rear) {
  const w = 112,
    h = rear ? 76 : 152
  const g = buffer(w, h)
  const image = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = y / h
      const dx = Math.abs(x - w / 2) - 6 - t * 5
      const pool = Math.exp(-((dx / (6 + 32 * t)) ** 2)) * (1 - t) ** 2
      const streak =
        Math.exp(-((dx / (1.9 + 7 * t)) ** 2)) * (1 - t) ** (rear ? 2.45 : 4)
      const alpha = Math.min(
        1,
        (rear ? 0.37 : 0.55) * pool + (rear ? 1.24 : 0.9) * streak,
      )
      const k = (y * w + x) * 4
      image.data[k] = rear ? 255 : 189 + streak * 53
      image.data[k + 1] = rear ? 11 + streak * 42 : 222 + streak * 29
      image.data[k + 2] = rear ? 20 : 255
      image.data[k + 3] = 255 * alpha
    }
  g.putImageData(image, 0, 0)
  return g.canvas
}

// Apply the asphalt in world coordinates so the highlights travel over
// the same grains when a car brakes, turns, or reverses.
export function makeLampPass() {
  const road = buffer(256, 256),
    rng = random(965)
  const pixels = road.createImageData(256, 256)
  for (let i = 3; i < pixels.data.length; i += 4)
    pixels.data[i] = 61 + 181 * rng() ** 2
  road.putImageData(pixels, 0, 0)
  const g = buffer(112, 284)
  const grain = g.createPattern(road.canvas, 'repeat')
  const head = lamps(false),
    tail = lamps(true)
  return (ctx, c, front) => {
    const hero = c.boost != null
    const stop = c.braking || (c.speed < 4 && !hero)
    g.save()
    g.clearRect(0, 0, 112, 284)
    g.translate(56, 180)
    g.globalAlpha = stop ? 1 : 0.32
    g.drawImage(tail, -56, front, 112, stop ? 76 : 43)
    g.scale(1, -1)
    g.globalAlpha = c.highBeam ? 1 : hero ? 0.93 : 0.67
    g.drawImage(head, -56, front, 112, c.highBeam ? 168 : hero ? 152 : 115)
    g.restore()
    g.save()
    g.globalCompositeOperation = 'destination-in'
    g.translate(56, 180)
    g.rotate(-c.a)
    g.translate(-c.x, -c.y)
    g.fillStyle = grain
    g.fillRect(c.x - 214, c.y - 214, 428, 428)
    g.restore()
    ctx.save()
    ctx.translate(c.x, c.y)
    ctx.rotate(c.a)
    ctx.globalCompositeOperation = 'lighter'
    ctx.drawImage(g.canvas, -56, -180)
    ctx.restore()
  }
}

// A fixed material mask for the windshields, painted roof and side trim.
export function finish(width, length) {
  const g = buffer(64, 144)
  g.translate(32, 72)
  g.scale(3, 3)
  const x = width / 2,
    y = length / 2
  g.beginPath()
  g.roundRect(-x, -y, width, length, [width * 0.34, width * 0.34, 3, 3])
  g.clip()
  g.fillStyle = '#ffffff38'
  g.fillRect(-x, -y, width, length)
  const sheen = g.createLinearGradient(-x, 0, x, 0)
  for (const [t, a] of [
    [0, 0.22],
    [0.07, 0.95],
    [0.14, 0.2],
    [0.24, 0],
    [0.76, 0],
    [0.86, 0.2],
    [0.93, 0.95],
    [1, 0.22],
  ])
    sheen.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  g.fillStyle = sheen
  g.fillRect(-x, -y, width, length)
  g.fillStyle = '#ffffff99'
  for (const d of [-1, 1]) {
    g.beginPath()
    g.roundRect(-x + 2, d * y * 0.45 - 3, width - 4, 6, 2)
    g.fill()
  }
  return g.canvas
}
