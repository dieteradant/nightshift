import './settings.css'
import { settings, change } from './settings.js'

const rows = [
  [
    'volume',
    'Volume',
    [
      [0, 'Off'],
      [0.35, 'Low'],
      [0.65, 'Medium'],
      [1, 'Full'],
    ],
  ],
  [
    'weather',
    'Weather',
    [
      ['auto', 'Changing'],
      ['clear', 'Clear'],
      ['rain', 'Rain'],
    ],
  ],
  [
    'quality',
    'Graphics',
    [
      ['auto', 'Auto'],
      ['high', 'Sharp'],
      ['low', 'Fast'],
    ],
  ],
  [
    'shake',
    'Camera shake',
    [
      [0, 'Off'],
      [0.5, 'Low'],
      [1, 'Full'],
    ],
  ],
  [
    'rumble',
    'Controller rumble',
    [
      [false, 'Off'],
      [true, 'On'],
    ],
  ],
]
const pad = [
  ['Steer · Walk', 'Left stick'],
  ['Accelerate · Brake', 'RT · LT'],
  ['Nitro · Sprint', 'A'],
  ['Handbrake · Punch', 'X'],
  ['Enter or exit', 'Y'],
  ['Horn', 'B'],
  ['Power-up', 'LB'],
  ['Crew', 'RB'],
  ['Siren · Hitch', 'L3 · R3'],
  ['Dispatch · Supplies', 'D-pad ↑ ↓'],
  ['Radio station', 'D-pad ← →'],
  ['Map · Pause', 'View · Menu'],
]
export function openSettings(connected, onChange, done) {
  const panel = document.getElementById('settings')
  panel.innerHTML = `
  <div class="set-head"><div><small>Nightshift &nbsp; / &nbsp; This device</small><h2 id="settings-title">Settings</h2></div>
  <button data-close aria-label="Close settings"><svg viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></svg></button></div>
  ${rows
    .map(
      ([name, label, options]) =>
        `<div class="set-row" role="group" aria-label="${label}"><b>${label}</b><div>${options
          .map(
            ([, text], i) =>
              `<button data-name="${name}" data-i="${i}">${text}</button>`,
          )
          .join('')}</div></div>`,
    )
    .join('')}
  <h3>Controller <span>${connected ? 'Connected' : 'Connect one and press any button'}</span></h3>
  <dl>${pad.map(([what, key]) => `<div><dt>${what}</dt><dd>${key}</dd></div>`).join('')}</dl>`
  const value = (b) =>
    rows.find((r) => r[0] === b.dataset.name)[2][Number(b.dataset.i)][0]
  const refresh = () => {
    for (const b of panel.querySelectorAll('[data-name]'))
      b.setAttribute(
        'aria-pressed',
        String(settings[b.dataset.name] === value(b)),
      )
  }
  function close() {
    panel.oncancel = panel.onclick = null
    panel.close()
    done()
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-close')) return close()
    change(b.dataset.name, value(b))
    refresh()
    onChange(b.dataset.name)
  }
  refresh()
  panel.showModal()
}
