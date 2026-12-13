import {
  boardBus,
  endDuty,
  lines,
  nextStop,
  previousStop,
  shuttleWarning,
  takeWheel,
  visitStop,
  localBus,
  atStop,
} from './shuttle.js'
import './shuttle.css'
const panel = document.getElementById('shuttle')
export function openBus(g, done) {
  const b = g.shuttle
  const warning = b ? '' : shuttleWarning(g)
  const info = b
    ? b.car
      ? b.local
        ? 'Press F or tap Request stop to get off. The bus will continue its loop. Take the wheel to start a paid route.'
        : 'Press F to request the next stop. You can take the wheel at any time.'
      : 'Stop inside each colored ring for 1.5 seconds. Complete the loop for a $250 bonus.'
    : warning ||
      'At a stop, press F or tap Wait to board the next bus. Choose Ride to start aboard or Drive for $25 per rider and a $250 loop bonus.'
  panel.innerHTML =
    `<header><div><small>Downtown  /  Local service</small><h2 id="bus-title">Night bus</h2></div>
 <button aria-label="Close bus menu" data-bus="close">×</button></header>
 <p>${info}</p>` +
    (warning
      ? ''
      : lines
          .map((l, i) => {
            if (b && i !== b.line) return ''
            const service = b ?? localBus(g, i)?.localBus
            const current = service?.hold
              ? (service.next + 3) % 4
              : service?.next
            const status =
              service && !b
                ? '<small>' +
                  (service.hold ? 'At ' : 'Next · ') +
                  l.stops[current].name +
                  '</small>'
                : ''
            return `<article style="--line:${l.color}"><div><strong>${l.code}</strong><b>${l.name}</b>${status}</div>
 <ol>${l.stops.map((s, k) => `<li class="${current === k ? 'next' : ''}">${s.name}</li>`).join('')}</ol>
 <div>${b ? `<button data-bus="resume">Resume</button><button data-bus="change">${b.car ? 'Take the wheel' : 'End duty'}</button>` : `<button data-bus="curb" data-line="${i}">At stop</button><button data-bus="ride" data-line="${i}">Ride</button><button data-bus="drive" data-line="${i}">Drive</button>`}</div></article>`
          })
          .join(''))
  function close(change = false) {
    panel.oncancel = panel.onclick = panel.onkeydown = null
    panel.close()
    done(change)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  panel.onkeydown = (e) => {
    if (e.code === 'KeyU' && !e.repeat) {
      e.stopPropagation()
      close()
    }
  }
  panel.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    const op = btn.dataset.bus
    if (op === 'close') return close()
    if (op === 'resume') return close(true)
    if (op === 'change') b.car ? takeWheel(g) : endDuty(g)
    else if (
      !(op === 'curb'
        ? visitStop(g, Number(btn.dataset.line))
        : boardBus(g, Number(btn.dataset.line), op === 'ride'))
    ) {
      panel.querySelector('p').textContent =
        'No room to board here. Try another line or move your car.'
      return
    }
    close(true)
  }
  panel.showModal()
}
export function busHUD(g, write) {
  const b = g.shuttle
  const hud = document.getElementById('hud')
  hud.classList.toggle('bus-duty', !!b && !b.cab)
  hud.classList.toggle('bus-ride', !!b?.car)
  if (b?.cab) {
    const q = nextStop(b)
    hud.style.setProperty('--bus-color', '#ffcb54')
    write(
      'run',
      b.car
        ? b.hold
          ? 'Arrived'
          : b.requested
            ? 'Stopping early'
            : 'Cab ride · ' + (b.price ? '$' + b.price : 'Free')
        : 'Cab pickup',
    )
    write('task', b.car ? q.name : b.loading ? 'Boarding…' : 'Wait at the curb')
    write(
      'carAction',
      !b.car
        ? 'Cancel cab'
        : b.hold || !b.car.speed
          ? 'Get out'
          : b.requested
            ? 'Stay aboard'
            : 'Stop early',
    )
    const button = document.getElementById('useCar')
    button.disabled = false
    button.classList.remove('watched')
    return
  }
  if (!b) {
    const stop = atStop(g)
    if (stop) {
      const { route, open, index } = stop
      const next = stop.c.localBus.next
      const away = (index - next + 4) % 4
      write(
        'footMode',
        route.code +
          ' · ' +
          (open
            ? 'Doors open'
            : away
              ? away + (away === 1 ? ' stop' : ' stops')
              : 'Inbound'),
      )
      write(
        'carAction',
        open
          ? 'Board ' + route.code
          : g.waitingBus
            ? 'Stop waiting'
            : 'Wait for ' + route.code,
      )
      document.getElementById('useCar').disabled = false
      document.getElementById('useCar').classList.remove('watched')
    }
    return
  }
  const l = lines[b.line],
    q = nextStop(b),
    from = previousStop(b)
  hud.style.setProperty('--bus-color', l.color)
  write(
    'run',
    l.code +
      ' · ' +
      (b.car
        ? b.requested
          ? 'Stop requested'
          : b.hold
            ? 'Doors open'
            : 'Next stop'
        : b.served + '/4 · ' + from.riders + ' riders'),
  )
  write('task', b.hold ? from.name : b.loading ? 'Boarding…' : q.name)
  if (b.car)
    write(
      'carAction',
      b.hold ? 'Get off' : b.requested ? 'Stay aboard' : 'Request stop',
    )
}
