export function random(seed) {
  function next() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  next.state = () => seed
  return next
}
