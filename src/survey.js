import grid from './elevation.json' with { type: 'json' }
import { gap, span } from './island.js'

const { left, top, pitch, width, rows } = grid
const heights = new Float32Array(width * rows.length)
for (let j = 0; j < rows.length; j++) {
  const [offset, encoded] = rows[j]
  const data = atob(encoded)
  for (let i = 0; i < data.length; i++) {
    const x = left + (offset + i) * pitch,
      y = top + j * pitch
    // Keep sea-level pavement under the existing bridge projection, including
    // its cutaway and both ramp mouths. Ease into the surrounding survey.
    const blend =
      y > 30900
        ? Math.max(0, Math.min(1, (gap({ x, y }, span) - 385) / 950))
        : 1
    heights[j * width + offset + i] =
      data.charCodeAt(i) * 2.25 * blend * blend * (3 - 2 * blend)
  }
}
// Interpolating a smooth surface avoids sudden changes in vertical velocity
// at sample boundaries. Each stored quarter meter spans 2.25 game units.
function row(k, t) {
  return (
    0.5 * (0.5 - t) ** 2 * heights[k - 1] +
    (0.75 - t * t) * heights[k] +
    0.5 * (0.5 + t) ** 2 * heights[k + 1]
  )
}
export function surveyedHeight(x, y) {
  const u = (x - left) / pitch,
    v = (y - top) / pitch
  const i = Math.round(u),
    j = Math.round(v)
  if (i < 1 || i >= width - 1 || j < 1 || j >= rows.length - 1) return 0
  const k = j * width + i,
    t = u - i,
    f = v - j
  return (
    0.5 * (0.5 - f) ** 2 * row(k - width, t) +
    (0.75 - f * f) * row(k, t) +
    0.5 * (0.5 + f) ** 2 * row(k + width, t)
  )
}
