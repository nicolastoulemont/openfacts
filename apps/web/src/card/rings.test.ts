// @vitest-environment node
import { draw } from "@understudy-build/minimal-map-charts"
import { describe, expect, it } from "vitest"

import { rings } from "./rings.ts"

describe("rings", () => {
  it("reads each ring of an outline as points, adding each step to the last point", () => {
    expect(rings("M10 20l5 0 0 -5z")).toEqual([
      [
        [10, 20],
        [15, 20],
        [15, 15],
      ],
    ])
    expect(rings("M0 0l1 0zM4 4l-1 0z")).toHaveLength(2)
  })

  it("reads a dot's two half circles as one ring around its centre", () => {
    const [ring = []] = rings("M6 10a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z")
    const distances = ring.map(([x, y]) => Math.hypot(x - 10, y - 10))

    expect(ring.length).toBeGreaterThan(8)

    for (const distance of distances) expect(distance).toBeCloseTo(4)
    expect(Math.min(...ring.map(([, y]) => y))).toBeCloseTo(6)
    expect(Math.max(...ring.map(([, y]) => y))).toBeCloseTo(14)
  })

  it("reads every path the world map draws", async () => {
    const drawn = await draw({ sheet: "world" })
    const paths = drawn.ok ? [drawn.scene.land, ...drawn.scene.shapes.map(({ path }) => path)] : []

    expect(paths.length).toBeGreaterThan(100)

    for (const path of paths) expect(rings(path).length).toBeGreaterThan(0)
  })
})
