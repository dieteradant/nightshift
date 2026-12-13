// Grudges start only when a crew has no more trust to lose. Gaining
// trust with that crew reconciles the two sides, even after a replay.
export const attitudes = ['Neutral', 'Wary', 'Hostile', 'Hunting']
export function goodwill(file, team, amount) {
  const prior = file.trust[team]
  file.trust[team] = Math.min(6, prior + amount)
  file.grudges[team] = 0
  return file.trust[team] - prior
}
export function offend(file, team) {
  if (file.trust[team]) {
    file.trust[team]--
    return 1
  }
  file.grudges[team] = Math.min(3, file.grudges[team] + 1)
  return 0
}
