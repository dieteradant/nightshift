// Keyframe index and crop, in a 1280x720 reference space. The video is 3x larger.
export const streets = {
  32: [0, 0, 800, 540],
  36: [620, 330, 120, 260],
  37: [540, 50, 740, 270],
  38: [610, 0, 670, 470],
  40: [610, 200, 140, 480],
  41: [540, 200, 270, 220],
  42: [540, 20, 270, 590],
}
export const photoFile = (name) => name + (name === 'walkers' ? '.png' : '.jpg')
// Lawns, rocks and paths. Nothing outside Central Park uses these.
export const parkFiles = Array.from({ length: 5 }, (_, i) => 'park' + i)
export const files = [
  'walkers',
  ...parkFiles,
  'billboards',
  'plazas',
  'facades',
  'taxis',
  'coupes',
  ...Array.from({ length: 14 }, (_, i) => String(i)),
  ...Object.keys(streets).map((n) => 'street' + n),
]

// Needed before the first frame. The page asks for them while the scripts
// are still on their way.
export const openingFiles = files.filter((name) => !parkFiles.includes(name))

// Native 4K crops from the two Times Square keyframes. The angle corrects
// the heading of each actual vehicle before it is turned by the simulation.
// [frame, centre, body width and length, rotation, game width and length]
export const fleet = [
  ['taxis', 644, 674, 46, 114, 0.01, 18, 44],
  ['coupes', 462, 296, 46, 131, 0.02, 17, 47],
  ['taxis', 737, 662, 44, 98, 0, 18, 41],
  ['coupes', 564, 510, 42, 110, 0.06, 17, 44],
  ['taxis', 620, 957, 46, 118, 0, 18, 46],
  ['coupes', 329, 611, 47, 123, 0, 19, 48],
  ['coupes', 385, 334, 39, 96, -0.02, 17, 42],
  ['taxis', 672, 834, 44, 105, 0.02, 18, 42],
  ['taxis', 737, 662, 44, 98, 0, 19, 43],
  ['taxis', 617, 477, 45, 116, 0.01, 20, 49],
]
