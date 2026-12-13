export const wallWidth = 512,
  wallHeight = 192
export const wallNames = [
  'office',
  'cobalt',
  'steel',
  'glass',
  'rose',
  'stone',
  'silver',
  'emerald',
  'navy',
  'amber',
  'coral',
  'smoked',
  'marquee',
  'violet',
  'ruby',
  'lobby',
  'warm',
  'lime',
  'arcade',
  'red',
]

// Tower, street frontage, and return around the corner. Use identifiable
// architecture on the central run and quieter surfaces on back streets.
const blocks = [
  ['steel', 'amber', 'smoked'],
  ['office', 'amber', 'steel'],
  ['silver', 'stone', 'office'],
  ['cobalt', 'lobby', 'navy'],
  ['steel', 'arcade', 'stone'],
  ['coral', 'ruby', 'steel'],
  ['rose', 'marquee', 'coral'],
  ['stone', 'red', 'silver'],
  ['smoked', 'lime', 'steel'],
  ['glass', 'arcade', 'coral'],
  ['navy', 'violet', 'smoked'],
  ['emerald', 'arcade', 'steel'],
  ['amber', 'coral', 'office'],
  ['steel', 'amber', 'smoked'],
]

export function materials(block, x) {
  let profile = blocks[block]
  if (block === 3 && x > 0) profile = ['navy', 'lobby', 'steel']
  if (block === 5 && x < -500) profile = ['steel', 'marquee', 'amber']
  if (block === 5 && x > 0) profile = ['smoked', 'amber', 'steel']
  if (block === 6 && x < 0) profile = ['stone', 'ruby', 'smoked']
  if (block === 7 && x < 0) profile = ['rose', 'marquee', 'smoked']
  if (block === 8 && x < 0) profile = ['silver', 'red', 'stone']
  if (block === 9 && x < 0) profile = ['coral', 'warm', 'rose']
  if (block === 10 && x > 0) profile = ['violet', 'lime', 'steel']
  if (block === 11 && x > 0) profile = ['steel', 'arcade', 'navy']
  if ((block <= 2 || block >= 12) && x > 0)
    profile = ['office', 'steel', 'silver']
  return profile.map((name) => wallNames.indexOf(name))
}
