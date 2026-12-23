// Device preferences. These stay out of saved shifts so that loading a
// career on another screen never changes its volume or picture quality.
const key = 'nightshift.settings.1'
export const choices = {
  volume: [0, 0.35, 0.65, 1],
  shake: [0, 0.5, 1],
  weather: ['auto', 'clear', 'rain'],
  quality: ['auto', 'high', 'low'],
  rumble: [true, false],
  sound: [true, false],
}
export function defaults(calm = false) {
  return {
    volume: 0.65,
    shake: calm ? 0 : 1,
    weather: 'auto',
    quality: 'auto',
    rumble: !calm,
    sound: false,
  }
}
export function clean(data, calm) {
  const result = defaults(calm)
  for (const [name, list] of Object.entries(choices))
    if (list.includes(data?.[name])) result[name] = data[name]
  return result
}
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  .matches
function read() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export const settings = clean(read(), calm)
export function change(name, value) {
  if (!choices[name]?.includes(value)) return false
  settings[name] = value
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(settings))
  } catch {}
  return true
}
