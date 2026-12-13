import {
  available,
  cycle,
  nowPlaying,
  selectStation,
  stations,
  studio,
  tuned,
  broadcasts,
} from './dial.js'
import { specs } from './models.js'
import './tuner.css'

const el = (id) => document.getElementById(id)
const panel = el('tuner')
const levels = ['Muted', 'Low', 'Medium', 'High']
const marks = [
  '<circle cx="40" cy="36" r="25"/><path d="M0 39H80M0 45H80M0 52H80M0 60H80" stroke="#291423" stroke-width="3"/><path d="M0 67H80M20 72H60" stroke="currentColor" stroke-width="2"/>',
  '<g fill="none" stroke="currentColor" stroke-width="5" transform="rotate(32 40 40)"><rect x="13" y="-8" width="54" height="74" rx="27"/><rect x="23" y="-8" width="34" height="64" rx="17"/><rect x="33" y="-8" width="14" height="54" rx="7"/></g>',
  '<g transform="translate(8 14) scale(2)"><path d="M1 10h4v6H1zM8 4h4v18H8zM15 0h4v26h-4zM22 6h4v14h-4zM29 10h3v6h-3z"/></g>',
  '<g fill="none" stroke="currentColor" stroke-width="2.5" transform="translate(40 40) rotate(45)">' +
    Array.from({ length: 6 }, (_, i) => {
      const a = 26 - i * 4
      return (
        '<rect x="' +
        -a +
        '" y="' +
        -a +
        '" width="' +
        a * 2 +
        '" height="' +
        a * 2 +
        '" transform="rotate(' +
        i * 9 +
        ')"/>'
      )
    }).join('') +
    '</g>',
]
function title(card, song) {
  return song.id === studio
    ? ['Drums', 'Drums + bass', 'Full mix'][
        card.best.filter(Boolean).length - 1
      ]
    : song.title
}
const cover = (id) =>
  '<svg aria-hidden="true" class="sleeve" viewBox="0 0 80 80">' +
  marks[id] +
  '</svg>'
export function inCar(g) {
  return !g.p.boat && !g.p.onFoot && !g.room && !g.ferry && g.p.damage < 100
}
export function ticker(g, sound, write) {
  const b = el('station')
  b.hidden = !sound.enabled || !inCar(g)
  if (b.hidden) return
  const id = tuned(g.radio, g.p.style),
    station = stations[id],
    { song } = nowPlaying(id, sound.ctx.currentTime)
  if (b.dataset.station !== station.fm) {
    b.dataset.station = station.fm
    b.style.setProperty('--fm', station.color)
    el('stationArt').innerHTML = cover(id)
  }
  write('stationName', station.fm + '  ' + station.name)
  write(
    'stationTrack',
    g.radio.muted
      ? 'Music off'
      : sound.receiver.failed === song
        ? 'Signal lost'
        : title(g.radio, song),
  )
}
const stamp = (t) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t) % 60).padStart(2, '0')
export function openTuner(g, sound, toggle, save, done) {
  const card = g.radio,
    style = g.p.style
  const buttons = stations
    .map(
      (s, i) =>
        '<button data-station="' +
        i +
        '" style="--ink:' +
        s.color +
        '" ' +
        (available(card, i) ? '' : 'disabled') +
        '><span>' +
        s.fm +
        '</span><b>' +
        s.name +
        '</b><small>' +
        (available(card, i) ? s.genre : 'Win Soundcheck') +
        '</small></button>',
    )
    .join('')
  panel.innerHTML = `<header><div><small>In-car radio &nbsp; / &nbsp; ${specs(g.p).name}</small><h2>FM tuner</h2></div><button data-close aria-label="Close tuner">×</button></header>
 <article><div id="cover"></div><div class="record"><small id="frequency"></small><strong id="broadcast"></strong><span id="track"></span><div class="groove"><i></i></div><div class="times"><span id="nextTrack"></span><span id="elapsed"></span></div></div></article>
 <div class="presets">${buttons}</div>
 <div class="volume"><span>Music</span>${levels.map((text, i) => '<button data-vol="' + i + '">' + text + '</button>').join('')}</div>
 <div class="tuner-foot"><span>Stations save by model</span><button id="listen"></button></div>`
  let id = -1,
    frame
  const text = (key, value) => {
    const n = el(key)
    if (n.textContent !== value) n.textContent = value
  }
  function refresh() {
    id = tuned(card, style)
    panel.style.setProperty('--ink', stations[id].color)
    el('cover').innerHTML = cover(id)
    text('frequency', stations[id].fm + ' FM  ·  ' + stations[id].genre)
    text('broadcast', stations[id].name)
    for (const node of panel.querySelectorAll('[data-station]'))
      node.setAttribute('aria-pressed', +node.dataset.station === id)
    for (const node of panel.querySelectorAll('[data-vol]'))
      node.setAttribute(
        'aria-pressed',
        +node.dataset.vol === (card.muted ? 0 : (card.volume ?? 2)),
      )
    text('listen', sound.enabled ? 'Mute sound' : 'Enable sound')
  }
  const bar = panel.querySelector('.groove i')
  function display() {
    const time = sound.ctx?.currentTime || 0
    const { song, offset } = nowPlaying(id, time)
    const list = broadcasts[id].songs
    const next = list[(list.indexOf(song) + 1) % list.length]
    if (sound.ctx)
      sound.receiver.update(
        sound.enabled && !document.hidden ? { id, gain: 1, pan: 0 } : null,
        card,
      )
    text('track', title(card, song))
    text('elapsed', stamp(offset) + ' / ' + stamp(song.length))
    text(
      'nextTrack',
      sound.receiver?.failed === song
        ? 'Signal lost'
        : !sound.enabled
          ? 'Sound off'
          : card.muted
            ? 'Music muted'
            : id === studio
              ? 'Studio loop'
              : 'Next · ' + next.title,
    )
    bar.style.transform = 'scaleX(' + offset / song.length + ')'
    frame = requestAnimationFrame(display)
  }
  function close() {
    cancelAnimationFrame(frame)
    panel.onclick = panel.oncancel = panel.onkeydown = null
    panel.close()
    done()
  }
  function command(key) {
    if (key === 'KeyM') toggle()
    else if (key === 'BracketLeft' || key === 'BracketRight') {
      cycle(card, style, key === 'BracketLeft' ? -1 : 1)
      save()
    }
    refresh()
  }
  panel.onkeydown = (e) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      !['KeyM', 'KeyN', 'BracketLeft', 'BracketRight'].includes(e.code)
    )
      return
    e.preventDefault()
    e.stopPropagation()
    if (!e.repeat) e.code === 'KeyN' ? close() : command(e.code)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled) return
    if (b.hasAttribute('data-close')) return close()
    if (b.id === 'listen') return command('KeyM')
    if (b.hasAttribute('data-vol')) {
      const level = +b.dataset.vol
      card.muted = !level
      if (level) card.volume = level
    } else if (!selectStation(card, style, +b.dataset.station)) return
    save()
    refresh()
  }
  refresh()
  panel.showModal()
  panel.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  panel.scrollTop = 0
  display()
}
