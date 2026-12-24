// The few facts that decide whether one street car can affect another, in
// flat rows. Every car asks about every other on each step and nearly all
// are irrelevant, so check here before opening the car itself. A row must
// be refreshed whenever its car has moved.
export class StreetTable {
  constructor() {
    this.cars = []
    this.x = new Float64Array(256)
    this.y = new Float64Array(256)
    this.segment = []
    this.ahead = []
    this.clearing = []
    this.crossing = []
    this.passing = []
  }
  fill(cars) {
    this.cars = cars
    if (cars.length > this.x.length) {
      this.x = new Float64Array(cars.length * 2)
      this.y = new Float64Array(cars.length * 2)
    }
    for (let i = 0; i < cars.length; i++) this.refresh(i)
    return this
  }
  refresh(i) {
    const c = this.cars[i],
      { segment, turn } = c
    this.x[i] = c.x
    this.y[i] = c.y
    this.segment[i] = segment ?? null
    // The junction this car is driving toward.
    this.ahead[i] = segment ? (c.d > 0 ? segment.end : segment.start) : null
    this.clearing[i] = c.clearing ?? null
    this.crossing[i] = turn?.committed ? turn.junction : null
    this.passing[i] = !!c.bypass
  }
  // Rows worth a full look for a car at x, y: anything close by or passing
  // and, for a car approaching a turn, everything using that junction or
  // the street beyond it.
  relevant(x, y, turn, out) {
    const { cars, passing, segment, ahead, clearing, crossing } = this
    let n = 0
    for (let i = 0; i < cars.length; i++)
      if (
        (Math.abs(this.x[i] - x) <= 148 && Math.abs(this.y[i] - y) <= 148) ||
        passing[i] ||
        (turn &&
          (ahead[i] === turn.node ||
            segment[i] === turn.next ||
            crossing[i] === turn.junction ||
            clearing[i] === turn.junction))
      )
        out[n++] = cars[i]
    out.length = n
    return out
  }
}
