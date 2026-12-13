// North is up. The avenue meets the pedestrian plazas at W 47th and W 42nd.
// These coordinates are shared by rendering, collisions, routes and foot traffic.
export const ROWS = 12,
  W = 1200,
  H = 700,
  RX = 91,
  RY = 76
export const slope = 0.225,
  half = 66,
  north = 4,
  south = 9
// North of Times Square Broadway bends towards Columbus Circle.
export const firstRow = -34,
  parkSouth = -8
export const parkTop = firstRow * H,
  parkBottom = parkSouth * H
export const besidePark = (j) => j >= firstRow && j < parkSouth
const bend = 3 * H,
  bendX = 2 * W - 380 - slope * H
const uptownSlope = (bendX - W) / (bend - parkBottom)
export const slopeAt = (y) => (y < bend ? uptownSlope : slope)
export const diagonalX = (y) => bendX + slopeAt(y) * (y - bend)
export const broadwayPoint = (j) => ({ x: diagonalX(j * H), y: j * H })
export const drives = (j) =>
  j >= parkSouth && (j < north || j >= south) && j < ROWS - 1
export const diagonalDistance = (p) =>
  (p.x - diagonalX(p.y)) / Math.hypot(1, slopeAt(p.y))
export const onBroadway = (p) =>
  p.y >= parkBottom - RY &&
  (p.y <= north * H + RY || p.y >= south * H - RY) &&
  Math.abs(diagonalDistance(p)) <= half
export const plazaRow = (j) => j >= north && j < south
export const signalPeriod = 9.5
export const verticalRed = (time, i, j) =>
  (Math.floor(time / signalPeriod) + i + j) % 2 === 0
// Until the two stop lines separate, running independent phases
// would strand cross traffic in the shared Eighth Avenue junction.
export const broadwayRed = (time, j) =>
  verticalRed(time, diagonalX(j * H) - W < 355 ? 1 : 2, j)
// The two plaza wedges meet at Seventh.
export function plazaEdges(j, t) {
  const [left0, right0, left1, right1] = [
    [-456, -105, -283, -105],
    [-283, -105, -143, -105],
    [105, 150, 105, 234],
    [105, 234, 105, 330],
    [228, 336, 333, 481],
  ][j - north]
  return [left0 + (left1 - left0) * t, right0 + (right1 - right0) * t]
}
