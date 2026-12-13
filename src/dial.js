import { models } from './models.js'

export const stations = [
  {
    name: 'Afterglow',
    fm: '88.3',
    color: '#ffbb83',
    genre: 'Electric soul',
    tracks: [
      ['Amber Windows', 84, 24],
      ['Ferry Lights', 92, 24],
      ['Room for Two', 78, 24],
    ],
  },
  {
    name: 'Turnstile',
    fm: '93.5',
    color: '#7bffce',
    genre: 'Breakbeats',
    tracks: [
      ['Token Run', 106, 28],
      ['Change at Essex', 114, 28],
      ['Last Local', 99, 28],
    ],
  },
  {
    name: 'Night Radio',
    fm: '96.4',
    color: '#ff89ab',
    genre: 'Your studio mix',
    tracks: [['On the Air', 120, 16]],
  },
  {
    name: 'Grid FM',
    fm: '101.7',
    color: '#b9adff',
    genre: 'Deep house',
    tracks: [
      ['West Side Wire', 124, 32],
      ['In Parallel', 129, 32],
      ['Blue Hour', 118, 32],
    ],
  },
]
export const studio = 2
export const broadcasts = stations.map(({ tracks }, id) => {
  let duration = 0
  const songs = tracks.map(([title, bpm, bars], i) => {
    const length = (bars * 240) / bpm,
      start = duration
    duration += length
    return {
      title,
      bpm,
      length,
      start,
      id,
      file: id === studio ? null : 'radio/' + id + '-' + i + '.mp3',
    }
  })
  return { duration, songs }
})
export function nowPlaying(id, seconds) {
  const { songs, duration } = broadcasts[id]
  const position = seconds % duration
  const song = songs.findLast((s) => position >= s.start)
  return { song, offset: position - song.start }
}
export const available = (card, id) =>
  Number.isInteger(id) && !!stations[id] && (id !== studio || !!card.best[0])
export function savedDial(data, best) {
  const presets = {}
  for (let i = 0; i < models.length; i++) {
    const id = data?.presets?.[i]
    if (available({ best }, id)) presets[i] = id
  }
  return {
    ...(Object.keys(presets).length ? { presets } : {}),
    ...([1, 2, 3].includes(data?.volume) ? { volume: data.volume } : {}),
  }
}
export function tuned(card, style) {
  const id = card.presets?.[style]
  if (available(card, id)) return id
  if (style === 9 && card.best[0]) return studio
  if ([0, 4, 5, 7, 10, 15].includes(style)) return 0
  if ([3, 8, 11, 12, 13, 18].includes(style)) return 3
  return 1
}
export function selectStation(card, style, id) {
  if (!Number.isInteger(style) || !models[style] || !available(card, id))
    return false
  card.presets ??= {}
  card.presets[style] = id
  card.muted = false
  return true
}
export function cycle(card, style, step) {
  if (step !== 1 && step !== -1) return false
  let id = tuned(card, style)
  do id = (id + step + stations.length) % stations.length
  while (!available(card, id))
  return selectStation(card, style, id)
}
