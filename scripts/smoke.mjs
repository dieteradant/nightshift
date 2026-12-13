import { wallNames, wallWidth, wallHeight } from '../src/facades.js'
import { files } from '../src/samples.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.cache', { recursive: true })
const browser = await chromium.launch()
const errors = []
async function open(opts) {
  const page = await browser.newPage({ ...opts, offline: true })
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('requestfailed', (req) => errors.push(req.url().slice(0, 100)))
  await page.goto(new URL('../Nightshift.html', import.meta.url).href)
  await page.waitForSelector('#task:not(:empty)', { timeout: 15000 })
  assert.equal(await page.textContent('#task'), 'Pick up the package')
  // Probe the animation sheets in both offline viewports.
  const motion = await page.evaluate(async (names) => {
    const entries = JSON.parse(document.getElementById('aerials').textContent)
    const result = []
    for (const [name, w, h] of [
      ['walkers', 24, 24],
      ['billboards', 192, 64],
      ['plazas', 640, 480],
    ]) {
      const img = new Image()
      img.src = entries[names.indexOf(name)]
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const g = canvas.getContext('2d', { willReadFrequently: true })
      const read = (n) => {
        const vertical = name === 'billboards'
        g.clearRect(0, 0, w, h)
        g.drawImage(
          img,
          vertical ? 0 : n * w,
          vertical ? n * h : 0,
          w,
          h,
          0,
          0,
          w,
          h,
        )
        return g.getImageData(0, 0, w, h).data
      }
      const a = read(0),
        b = read(3)
      result.push([
        img.width,
        img.height,
        a.some((v, i) => Math.abs(v - b[i]) > 32),
      ])
    }
    return result
  }, files)
  assert.deepEqual(motion, [
    [168, 480, true],
    [192, 3136, true],
    [2560, 1920, true],
  ])
  return page
}
try {
  const page = await open({ viewport: { width: 1440, height: 900 } })
  await page.waitForTimeout(3750)
  await page.screenshot({ path: '.cache/offline.png' })
  // Verify that the offline bundle actually drew buildings, not just its 2D fallback.
  const scene = await page.evaluate(
    ({ layers, width, height }) => {
      const gl = document.getElementById('towers').getContext('webgl2')
      const photos = JSON.parse(document.getElementById('aerials').textContent)
      // Check that every rectified wall made it onto the GPU, including the
      // last slice of the vertically stacked offline JPEG.
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      const sampler = gl.getUniformLocation(program, 'facades')
      gl.activeTexture(gl.TEXTURE0 + gl.getUniform(program, sampler))
      const walls = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)
      const fbo = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      const fingerprints = new Set()
      const sample = new Uint8Array(4 * 4 * 4)
      for (let i = 0; i < layers; i++) {
        gl.framebufferTextureLayer(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          walls,
          0,
          i,
        )
        gl.readPixels(
          width / 2,
          height / 2,
          4,
          4,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          sample,
        )
        if (sample.some((v, k) => k % 4 !== 3 && v > 0))
          fingerprints.add(sample.join(','))
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.deleteFramebuffer(fbo)
      gl.activeTexture(gl.TEXTURE0)
      return {
        walls: fingerprints.size,
        views: photos.length,
        shader: !!gl?.getParameter(gl.CURRENT_PROGRAM),
        error: gl?.getError(),
      }
    },
    { layers: wallNames.length, width: wallWidth, height: wallHeight },
  )
  assert.deepEqual(scene, {
    walls: wallNames.length,
    views: files.length,
    shader: true,
    error: 0,
  })
  const signs = () =>
    page.evaluate(() => {
      const gl = document.getElementById('towers').getContext('webgl2')
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      return Array.from(
        gl.getUniform(program, gl.getUniformLocation(program, 'playback[0]')),
      )
    })
  const before = await signs()
  await page.waitForTimeout(380)
  assert.notDeepEqual(await signs(), before)
  await page.click('#audio')
  await page.keyboard.down('w')
  await page.waitForFunction(() =>
    document.querySelector('#task').textContent.startsWith('Checkpoint'),
  )
  await page.keyboard.up('w')
  await page.keyboard.press('Tab')
  assert.equal(await page.innerText('#menuTitle'), 'CITY MAP')
  const paused = await page.innerText('#digits')
  const frozen = await signs()
  await page.waitForTimeout(250)
  assert.equal(await page.innerText('#digits'), paused)
  assert.deepEqual(await signs(), frozen)
  await page.click('#resume')
  await page.keyboard.press('Escape')
  await page.click('#restart')
  assert.equal(await page.innerText('#digits'), '000')
  await page.keyboard.press('c')
  await page.waitForFunction(
    () =>
      document.querySelector('#task').textContent === 'Explore Central Park',
  )
  await page.keyboard.press('Tab')
  await page.selectOption('#stops', '1')
  await page.waitForFunction(() =>
    document.querySelector('#street').textContent.includes('Tavern'),
  )
  await page.keyboard.press('c')
  await page.waitForFunction(
    () => document.querySelector('#task').textContent === 'Pick up the package',
  )
  await page.keyboard.press('f')
  await page.waitForSelector('#footMode:visible')
  await page.keyboard.down('Shift')
  // The passing taxi can block the left door. Sprint along the road.
  await page.keyboard.down('w')
  await page.waitForFunction(
    () => document.getElementById('footMode').textContent === 'Sprinting',
  )
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  async function visit(name) {
    await page.keyboard.press('Tab')
    await page.selectOption('#destinations', { label: name })
    await page.waitForSelector('#menu', { state: 'hidden' })
  }
  await visit('York St · DUMBO')
  await page.keyboard.press('f')
  await page.waitForSelector('#train:visible')
  await page.selectOption('#train', '8')
  await page.waitForFunction(
    () => document.querySelector('#task').textContent === 'Delancey St · Essex',
  )
  await page.keyboard.press('f')
  await visit('Orchard Records')
  await page.keyboard.press('f')
  await page.waitForFunction(
    () => document.querySelector('#run').textContent === 'Interior',
  )
  await page.keyboard.press('f')
  await visit('South Street Seaport')
  await page.keyboard.press('f')
  await page.waitForFunction(
    () => document.querySelector('#run').textContent === 'Harbor',
  )
  await page.keyboard.down('w')
  await page.waitForFunction(
    () => Number(document.querySelector('#digits').textContent) > 15,
  )
  await page.keyboard.up('w')
  await page.close()
  const touch = await open({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await touch.screenshot({ path: '.cache/touch.png' })
  await touch.locator('[data-key="up"]').tap()
  await touch.locator('#radar').tap()
  assert.equal(await touch.innerText('#menuTitle'), 'CITY MAP')
  await touch.selectOption('#stops', '2')
  await touch.waitForFunction(
    () =>
      document.querySelector('#task').textContent === 'Explore Central Park',
  )
  assert.equal(await touch.isHidden('#menu'), true)
  await touch.locator('#useCar').tap()
  await touch.waitForSelector('#footMode:visible')
  await touch.waitForFunction(
    () => document.querySelector('#carAction').textContent === 'Enter car',
  )
  await touch.locator('#useCar').tap()
  await touch.waitForSelector('#gauge:visible')
  await touch.locator('#radar').tap()
  await touch.selectOption('#destinations', { label: 'Broadway Diner' })
  await touch.locator('#useCar').tap()
  await touch.waitForFunction(
    () => document.querySelector('#run').textContent === 'Interior',
  )
  await touch.locator('#useCar').tap()
  await touch.waitForFunction(() => !document.querySelector('#towers').hidden)
  assert.deepEqual(errors, [])
  console.log('Offline desktop and touch checks passed')
} finally {
  await browser.close()
}
