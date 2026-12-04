type Point = readonly [number, number]

// How many straight lines draw half a circle.
const segments = 8

// Half a circle from one point to the other, as the points along it. `sweep`
// turns it the way SVG's sweep flag does.
const half = (from: Point, to: Point, sweep: boolean): ReadonlyArray<Point> => {
  const x = (from[0] + to[0]) / 2
  const y = (from[1] + to[1]) / 2
  const radius = Math.hypot(from[0] - x, from[1] - y)
  const start = Math.atan2(from[1] - y, from[0] - x)

  return Array.from({ length: segments }, (_, index) => {
    const angle = start + ((sweep ? 1 : -1) * Math.PI * (index + 1)) / segments

    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const
  })
}

// A map path as rings of points, for the card to fill. The map package draws
// each ring as a move then relative lines, and a country too small to draw
// as a dot of two half circles, which become short lines here.
export const rings = (path: string): ReadonlyArray<ReadonlyArray<Point>> => {
  const tokens = path.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []
  const found: Array<ReadonlyArray<Point>> = []
  let ring: Array<Point> = []
  let at: Point = [0, 0]
  let command = ""
  let index = 0

  const next = () => Number(tokens[index++] ?? 0)

  const close = () => {
    if (ring.length > 0) found.push(ring)
    ring = []
  }

  while (index < tokens.length) {
    const token = tokens[index] ?? ""

    if (/[A-Za-z]/.test(token)) {
      command = token
      index += 1

      if (command === "z") close()
    } else if (command === "M") {
      close()
      at = [next(), next()]
      ring.push(at)
    } else if (command === "l") {
      at = [at[0] + next(), at[1] + next()]
      ring.push(at)
    } else if (command === "a") {
      // Radii, rotation and the large-arc flag: a half circle needs none.
      index += 4
      const sweep = next() === 1
      const to: Point = [at[0] + next(), at[1] + next()]

      ring.push(...half(at, to, sweep))
      at = to
    } else {
      throw new Error(`The card cannot draw the map path command "${command}"`)
    }
  }

  close()

  return found
}
