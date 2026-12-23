import { canSignal } from './medic.js'
import { switchTime } from './search.js'
import { arrestTime } from './pursuit.js'
import { map } from './render.js'
import { exchange, rideAvailable, lastStand } from './duo-street.js'
import { specs } from './models.js'
import './duo.css'
import { Duel, courses, colors, holdTime } from './duo.js'
import { dist } from './game.js'

const controls = [
  'up',
  'down',
  'left',
  'right',
  'boost',
  'brake',
  'reset',
  'use',
  'signal',
]
const layouts = [
  [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'ShiftLeft',
    'Space',
    'KeyR',
    'KeyF',
    'KeyH',
  ],
  [
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ShiftRight',
    'Slash',
    'Backspace',
    'Enter',
    'KeyL',
  ],
]
const text = (el, value) => {
  if (el.textContent !== value) el.textContent = value
}
function pane(i) {
  return `<div class="duo-pane" style="--ink:${colors[i]}">
  <canvas aria-label="Player ${i + 1} camera"></canvas>
  <div class="duo-info"><b>P${i + 1}</b><div><small></small><strong></strong></div></div>
  <div class="duo-dash"><strong>0</strong> MPH <i></i> N₂O</div>
  <div class="duo-heat" hidden><span></span><b></b></div>
  <div class="duo-radar" aria-hidden="true"><canvas width="256" height="256"></canvas><span>N</span></div>
  <button class="duo-signal" data-drive="signal" hidden>Horn</button>
  <button class="duo-use" data-drive="use" hidden></button>
  <div class="duo-controls">${['←', '→', '↺', 'N₂O', 'P', '↓', '↑'].map((label, j) => `<button data-drive="${['left', 'right', 'reset', 'boost', 'brake', 'down', 'up'][j]}">${label}</button>`).join('')}</div>
  </div>`
}
const template = `
<div class="duo-split" hidden>${pane(0)}${pane(1)}
<button class="duo-time" aria-label="Pause match"></button>
<div class="duo-count"></div></div>
<div class="duo-cover"><div class="duo-card">
<div class="duo-brand">NIGHTSHIFT <span>LOCAL &nbsp; / &nbsp; 2 PLAYERS</span></div>
<h2>Head to head</h2>
<div class="duo-record"></div><p class="duo-summary"></p>
<div class="duo-setup">
<div class="duo-tabs"><button data-mode="race">Gate race</button><button data-mode="cargo">Hot cargo</button><button data-mode="relay">Car relay</button><button data-mode="roam">Free roam</button></div>
<p></p>
<label>District <select>${courses.map((d, i) => `<option value="${i}">${d.name}</option>`).join('')}</select></label>
<div class="duo-policing" hidden>
<small>Police</small><small>Co-op getaway</small>
<button data-response="off">Off</button><button data-response="patrol">Patrols</button>
${[2, 4, 6].map((n) => `<button data-response="${n}" aria-label="Co-op getaway, ${n} stars">${n}★</button>`).join('')}
</div>
</div>
<div class="duo-help">
<div><b>P1</b> WASD <span>Left Shift · Space · R · H</span></div>
<div><b>P2</b> Arrows <span>Right Shift · / · Backspace · L</span></div>
<small>Drive &nbsp; / &nbsp; Nitro · Handbrake · Reset · Horn or siren</small>
<p class="duo-keys"><b>F</b> P1 &nbsp; · &nbsp; <b>Enter</b> P2 &nbsp; / &nbsp; Get in or out</p>
</div>
<div class="duo-actions">
<button class="duo-start">Start match</button><button class="duo-change">Change event</button>
<button class="duo-exit">Return to shift</button>
</div>
</div></div>`

const titles = {
  race: 'Gate race',
  cargo: 'Hot cargo',
  relay: 'Car relay',
  roam: 'Free roam',
}
const rules = {
  race: 'Follow the chevrons and clear each gate in order. First to the flag wins. Each gate refills nitro.',
  cargo:
    'Collect the parcel. Bump the carrier to steal it. Hold it for 20 seconds in total to win.',
  relay:
    'Race three cars to the flag. Drive into each swap ring to park automatically. Sprint to a fresh car or take one from traffic.',
  roam: 'Explore together without a timer. Take cars from traffic or stand beside the other player’s stopped car to ride along. The driver can step out to hand over the wheel.',
}
const touch = matchMedia('(any-pointer: coarse)')
function streetInfo(g, action) {
  const { p, match: m } = g
  const seat = rideAvailable(g)
  const target = g.targetCar
  const label = g.exiting
    ? 'Cancel'
    : p.onFoot
      ? seat
        ? 'Ride'
        : target
          ? 'Enter car'
          : 'Take car'
      : 'Get out'
  text(action, label)
  const leg = [0, ...m.exchanges].indexOf(lastStand(g)) + 1
  const status = m.roam
    ? m.passenger === g
      ? 'Passenger'
      : m.passenger
        ? 'Driving together'
        : m.stars
          ? 'Co-op getaway'
          : 'Free roam'
    : 'Leg ' + leg + '/3 · ' + g.score + '/' + m.course.steps.length + ' gates'
  const hint = touch.matches ? '' : (g.index ? 'Enter' : 'F') + ' · '
  const distance = g.goal ? ' · ' + Math.round(dist(p, g.goal) / 9) + ' m' : ''
  let task
  if (g.freeze) task = g.resetUntil > g.clock ? 'Busted' : 'Resetting…'
  else if (g.swapping) task = 'Switching cars…'
  else if (g.exiting || m.passenger?.exiting) task = 'Stopping…'
  else if (g.notice && g.clock < g.until) task = g.notice
  else if (seat) task = hint + 'Ride with P' + (2 - g.index)
  else if (p.onFoot && target) task = hint + 'Take ' + specs(target).name
  else if (m.passenger === g) task = hint + 'Leave car'
  else if (m.passenger) task = hint + 'Hand over wheel'
  else if (m.roam)
    task =
      (p.onFoot ? 'On foot' : specs(p).name) + ' · P' + (2 - g.index) + distance
  else if (p.onFoot) task = 'Find a fresh car' + distance
  else
    task =
      (exchange(g) ? 'Swap cars' : (g.goal?.label ?? 'Finished')) + distance
  return [status, task]
}
function wantedView(root) {
  const panel = root.querySelector('.duo-heat'),
    stars = panel.querySelector('span'),
    status = panel.querySelector('b')
  return (g) => {
    const m = g.match
    panel.hidden = !m.patrols || (!g.heat && !m.stars)
    if (panel.hidden) return
    const swap = g.search?.switchUntil
    const arrest = g.arrest > 0
    const label = !g.heat
      ? g.resetUntil > g.clock
        ? 'Busted'
        : g.peer.heat
          ? 'Waiting for P' + (2 - g.index)
          : 'Escaped'
      : arrest
        ? 'Arrest ' + Math.ceil((100 * g.arrest) / arrestTime) + '%'
        : g.tracked
          ? g.airUnit
            ? 'Air pursuit'
            : 'In pursuit'
          : swap
            ? 'Switch ' + Math.ceil(swap - g.clock) + 's'
            : 'Search ' + Math.ceil(g.cooldown) + 's'
    text(stars, g.heat ? '★'.repeat(g.heat) : 'Clear')
    text(status, label)
    panel.classList.toggle('danger', arrest)
    panel.classList.toggle('safe', !g.heat)
    const level = !g.heat
      ? 1
      : arrest
        ? g.arrest / arrestTime
        : g.tracked
          ? 0
          : swap
            ? 1 - (swap - g.clock) / switchTime
            : 1 - g.cooldown / g.cooldownMax
    panel.style.setProperty('--level', Math.round(level * 100) + '%')
  }
}
function playerView(root) {
  const updateWanted = wantedView(root)
  const canvas = root.querySelector('canvas'),
    ctx = canvas.getContext('2d', { alpha: false })
  const points = root.querySelector('small'),
    objective = root.querySelector('strong')
  const speed = root.querySelector('.duo-dash strong'),
    boost = root.querySelector('i')
  const radar = root.querySelector('.duo-radar canvas').getContext('2d')
  const signal = root.querySelector('.duo-signal')
  const action = root.querySelector('.duo-use'),
    dash = root.querySelector('.duo-dash')
  let camera
  return (renderer, g, dt, viewport, first) => {
    // Both views use the same skyline buffers and texture atlas. Copy
    // the completed frame before advancing the other driver's camera.
    if (first) camera = { zoom: 1, offsetX: 0, offsetY: -48 }
    Object.assign(renderer, camera)
    renderer.draw(g, dt, viewport)
    const { zoom, offsetX, offsetY } = renderer
    camera = { zoom, offsetX, offsetY }
    const overlay = renderer.g.canvas
    if (canvas.width !== overlay.width || canvas.height !== overlay.height) {
      canvas.width = overlay.width
      canvas.height = overlay.height
    }
    if (
      !renderer.buildings.canvas.hidden &&
      renderer.buildings.gl &&
      !renderer.buildings.gl.isContextLost()
    )
      ctx.drawImage(renderer.buildings.canvas, 0, 0)
    ctx.drawImage(overlay, 0, 0)
    map(radar, g, 128)
    updateWanted(g)
    const m = g.match
    text(speed, String(Math.round(g.p.speed / 4)))
    boost.style.setProperty('--boost', g.p.boost + '%')
    action.hidden = !m.street
    dash.hidden = g.p.onFoot
    signal.hidden = g.p.onFoot || m.passenger === g
    if (!signal.hidden) {
      text(signal, canSignal(g.p) ? 'Siren' : 'Horn')
      signal.classList.toggle('on', !!g.p.beacon || g.p.hornUntil > g.clock)
    }
    root.classList.toggle('walking', g.p.onFoot)
    if (m.street) {
      const [status, task] = streetInfo(g, action)
      text(points, status)
      text(objective, task)
      return
    }
    text(
      points,
      m.cargo
        ? `${g.score.toFixed(1)} / ${holdTime} s`
        : `Gate ${Math.min(g.score + 1, m.course.steps.length)} / ${m.course.steps.length}`,
    )
    const goal = g.goal
    const label = m.cargo
      ? !m.owner
        ? 'Collect parcel'
        : m.owner === g
          ? 'Keep the parcel'
          : 'Tag carrier'
      : (goal?.label ?? 'Finished')
    text(
      objective,
      g.freeze
        ? 'Resetting…'
        : label + (goal ? ' · ' + Math.round(dist(g.p, goal) / 9) + ' m' : ''),
    )
  }
}
export function localPlay(renderer, sound, toggleSound, onReturn) {
  const root = document.createElement('dialog')
  root.id = 'duo'
  root.setAttribute('aria-label', 'Nightshift local multiplayer')
  root.innerHTML = template
  document.body.append(root)
  const find = (s) => root.querySelector(s)
  const cover = find('.duo-cover'),
    split = find('.duo-split'),
    start = find('.duo-start'),
    change = find('.duo-change'),
    record = find('.duo-record'),
    timer = find('.duo-time'),
    count = find('.duo-count')
  const panes = [...root.querySelectorAll('.duo-pane')]
  const views = panes.map(playerView)
  const keys = [new Set(), new Set()],
    wins = [0, 0]
  const padButtons = []
  let match,
    event = 'race',
    response = 'patrol',
    acc = 0,
    first = true
  function clear() {
    for (const k of keys) {
      k.clear()
      k.steer = 0
    }
    if (match) for (const g of match.drivers) g.action = false
    for (const button of root.querySelectorAll('.pressed'))
      button.classList.remove('pressed')
  }
  for (const [i, panel] of panes.entries()) {
    for (const button of panel.querySelectorAll('button')) {
      const action = button.dataset.drive
      button.onpointerdown = (e) => {
        e.preventDefault()
        button.setPointerCapture(e.pointerId)
        if (action === 'signal') match.signal(i)
        else if (action === 'use') match.use(i)
        else if (action === 'reset') match.reset(i)
        else keys[i].add(action)
        button.classList.add('pressed')
      }
      button.onlostpointercapture = () => {
        keys[i].delete(action)
        button.classList.remove('pressed')
      }
    }
  }
  const best = new Map()
  const key = () => match.course.name + ' · ' + match.stars + '★ getaway'
  const responses = [...root.querySelectorAll('[data-response]')]
  for (const button of responses)
    button.onclick = () => {
      response = button.dataset.response
      mode('roam')
    }
  function mode(value) {
    event = value
    for (const b of root.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', String(b.dataset.mode === value))
    const roam = value === 'roam',
      getaway = roam && Number(response) > 0
    find('.duo-policing').hidden = !roam
    for (const button of responses)
      button.setAttribute(
        'aria-pressed',
        String(response === button.dataset.response),
      )
    find('h2').textContent = getaway
      ? 'Co-op getaway'
      : roam
        ? 'Free roam'
        : 'Head to head'
    find('.duo-setup p').textContent = getaway
      ? 'Lose both wanted levels in 90 seconds. Take separate cars or share one. One arrest ends the run.'
      : roam && response === 'patrol'
        ? 'Taking moving cars, hard crashes and hitting pedestrians attract police. Stand by your partner’s stopped car to ride along.'
        : rules[event]
    start.textContent = getaway
      ? 'Start getaway'
      : roam
        ? 'Start free roam'
        : 'Start match'
    record.hidden = roam || !wins.some(Boolean)
    find('.duo-keys').hidden = event !== 'relay' && event !== 'roam'
  }
  for (const b of root.querySelectorAll('[data-mode]'))
    b.onclick = () => mode(b.dataset.mode)
  mode('race')
  function menu() {
    clear()
    if (match) sound.update(match.drivers[0].p, true)
    const result = match?.result
    cover.hidden = false
    find('h2').textContent = !match
      ? 'Head to head'
      : !result
        ? 'Paused'
        : match.stars
          ? result.success
            ? 'Both clear'
            : 'Getaway failed'
          : result.winner === null
            ? 'Draw'
            : 'Player ' + (result.winner + 1) + ' wins'
    find('.duo-setup').hidden = !!match
    split.inert = true
    record.hidden = !match && !wins.some(Boolean)
    record.textContent =
      (match ? match.course.name + ' · ' + titles[event] + '   /   ' : '') +
      'Wins   ' +
      wins.join(' – ')
    const summary = find('.duo-summary')
    summary.hidden = !match
    if (match)
      summary.textContent =
        match.drivers
          .map(
            (g, i) =>
              'P' +
              (i + 1) +
              '   ' +
              (match.roam
                ? g.taken + ' rides'
                : match.cargo
                  ? g.score.toFixed(1) + ' s'
                  : g.score + ' / ' + match.course.steps.length + ' gates'),
          )
          .join('   ·   ') +
        '   ·   ' +
        match.elapsed.toFixed(1) +
        ' s elapsed'
    start.textContent = !match ? 'Start match' : result ? 'Rematch' : 'Resume'
    if (!match) mode(event)
    else if (match.stars) {
      record.textContent =
        key() +
        (best.has(key()) ? ' · Best ' + best.get(key()).toFixed(1) + ' s' : '')
      summary.textContent =
        (result ? result.reason : 'Lose both wanted levels') +
        ' · ' +
        match.elapsed.toFixed(1) +
        ' s elapsed'
    } else if (match.roam) {
      record.textContent =
        match.course.name +
        ' · ' +
        (match.patrols ? 'Patrols on' : 'Police off')
      if (match.patrols)
        summary.textContent = match.drivers
          .map(
            (g, i) =>
              'P' +
              (i + 1) +
              ' · ' +
              g.taken +
              ' rides · ' +
              g.escapes +
              ' escapes · ' +
              g.busts +
              ' arrests',
          )
          .join('\n')
    }
    change.hidden = !match
    start.focus({ preventScroll: true })
  }
  function play() {
    if (!match || match.result) {
      match = new Duel(
        courses[Number(find('select').value)],
        event,
        (e, detail) => sound.event(e, detail),
        Number(response) || response,
      )
      first = true
      text(count, match.countdown ? String(match.countdown) : '')
      acc = 0
    }
    clear()
    split.hidden = false
    split.inert = false
    cover.hidden = true
    start.blur()
  }
  let soloCamera
  function leave() {
    clear()
    match = null
    split.hidden = true
    root.close()
    Object.assign(renderer, soloCamera)
    onReturn()
  }
  function escape() {
    if (!match) leave()
    else if (match.result) change.click()
    else if (cover.hidden) menu()
    else play()
  }
  function pause() {
    if (root.open && cover.hidden) menu()
  }
  root.oncancel = (e) => {
    e.preventDefault()
    escape()
  }
  start.onclick = play
  change.onclick = () => {
    match = null
    menu()
  }
  timer.onclick = pause
  find('.duo-exit').onclick = leave
  return {
    get active() {
      return root.open
    },
    open() {
      const { zoom, offsetX, offsetY } = renderer
      soloCamera = { zoom, offsetX, offsetY }
      root.showModal()
      menu()
    },
    pause,
    get playing() {
      return root.open && cover.hidden
    },
    pad(i, pad, pads) {
      const driver = match.drivers[i]
      pads.drive('duo' + i, pad, keys[i], !driver.p.onFoot)
      if (!pad) return
      const held = (n) => pad.buttons[n]?.pressed
      const before = (padButtons[i] ??= {})
      const once = (n, act) => {
        if (held(n) && !before[n]) act()
        before[n] = held(n)
      }
      once(3, () => match.use(i))
      once(1, () => match.signal(i))
      once(8, () => match.reset(i))
      once(9, menu)
    },
    key(e, down) {
      if (down && (e.ctrlKey || e.altKey || e.metaKey)) return
      if (e.code === 'Escape') {
        e.preventDefault()
        if (down && !e.repeat) escape()
        return
      }
      if (e.code === 'KeyM' && down && !e.repeat) toggleSound()
      if (!cover.hidden) return
      for (const [i, layout] of layouts.entries()) {
        const action = controls[layout.indexOf(e.code)]
        if (!action) continue
        e.preventDefault()
        if (e.repeat) continue
        if (action === 'signal') {
          if (down) match.signal(i)
        } else if (action === 'use') {
          if (down) match.use(i)
        } else if (action === 'reset') {
          if (down) match.reset(i)
        } else if (down) keys[i].add(action)
        else keys[i].delete(action)
      }
    },
    frame(dt) {
      if (!cover.hidden) return
      acc += dt
      while (acc >= 1 / 90) {
        match.step(1 / 90, keys)
        acc -= 1 / 90
      }
      const viewport = {
        width: panes[0].clientWidth,
        height: panes[0].clientHeight,
      }
      for (const [i, view] of views.entries())
        view(renderer, match.drivers[i], dt, viewport, first)
      first = false
      const n =
        match.roam && !match.stars
          ? Math.floor(match.elapsed)
          : Math.ceil(match.seconds)
      text(
        timer,
        'Ⅱ  ' + Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'),
      )
      text(
        count,
        match.countdown
          ? String(Math.ceil(match.countdown))
          : (!match.roam || match.stars) && match.elapsed < 0.55
            ? 'GO'
            : '',
      )
      const [a, b] = match.drivers
      const fleet = a.patrols
      const range = (g) =>
        fleet.reduce((d, c) => Math.min(d, dist(c, g.p)), Infinity)
      const listener = a.p.beacon
        ? a
        : b.p.beacon
          ? b
          : fleet.length
            ? range(a) <= range(b)
              ? a
              : b
            : a.p.speed >= b.p.speed
              ? a
              : b
      sound.update(
        listener.p,
        false,
        fleet,
        listener.airUnit || listener.peer?.airUnit,
        listener.clock,
      )
      if (match.result) {
        if (match.stars) {
          if (match.result.success)
            best.set(
              key(),
              Math.min(best.get(key()) ?? Infinity, match.elapsed),
            )
        } else if (match.result.winner !== null) wins[match.result.winner]++
        menu()
      }
    },
  }
}
