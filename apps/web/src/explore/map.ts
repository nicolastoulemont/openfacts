import { type Country, inYear, type Ranked, type Region, regionOf, Year } from "@repo/domain"
import {
  type Credit,
  describe,
  draw,
  type Scale,
  type Scene,
  type Shade,
  type SheetId,
  sheetIds,
} from "@understudy-build/minimal-map-charts"
import { Data, Match } from "effect"

// A country with a map of its own, showing its regions.
type National = Extract<Country, SheetId>

// The map a ranking draws: a single country's own map; else the first region
// holding every country; else the world.
export type Sheet = Data.TaggedEnum<{
  Country: { readonly country: National }
  Region: { readonly region: Region }
  World: {}
}>

const Sheet = Data.taggedEnum<Sheet>()

// One shade's range of values, as a map's key shows it.
export interface Band {
  readonly shade: Shade
  readonly low: number
  readonly high: number
}

// One year's map: what it draws, and its key, lowest values first.
export interface Drawing {
  readonly sheet: Sheet
  readonly scene: Scene
  readonly key: ReadonlyArray<Band>
}

const isNational = (country: Country): country is National =>
  sheetIds.some((each) => each === country)

const sheetOf = (countries: ReadonlyArray<Country>): Sheet => {
  const [country, ...others] = countries
  const region = regionOf(countries)

  if (country !== undefined && others.length === 0 && isNational(country))
    return Sheet.Country({ country })

  return region === undefined ? Sheet.World() : Sheet.Region({ region })
}

const idOf = (sheet: Sheet): SheetId =>
  Match.valueTags(sheet, {
    Country: ({ country }) => country,
    Region: ({ region }) => region.id,
    World: () => "world" as const,
  })

// How many shades a map uses, lightest for the lowest values.
const classes = 5

// Shades fixed across a span: breaks that split every value of every year
// into five groups of about the same size, lowest first. A shade then means
// the same values in each year, so a country that darkens has grown past
// others' earlier values, not only overtaken its neighbours. Equal values
// share a group, and no break sits at the lowest value, so no group is empty.
const breaks = (sorted: ReadonlyArray<number>): Scale => {
  const [lowest = 0] = sorted

  const at = Array.from(
    { length: classes - 1 },
    (_, index) => sorted[Math.ceil(((index + 1) * sorted.length) / classes)],
  ).flatMap((each) => (each !== undefined && each > lowest ? [each] : []))

  return { kind: "breaks", at: [...new Set(at)] }
}

// A palette step, from 0 to 4, for a shade: its strength across the five
// steps, or the middle one for a diverging scale's neutral class.
export const step = (shade: Shade) =>
  shade.kind === "middle" ? 2 : Math.round(shade.strength * (classes - 1))

// Whether a credit's licence asks for the adapted boundaries to be offered,
// as ODbL 4.6 does.
export const shares = (credit: Credit) => credit.license.split("; ").includes("ODbL 1.0")

// Where the adapted boundaries of every map can be downloaded.
export const derived = "https://www.npmjs.com/package/@understudy-build/minimal-map-charts"

const drawingOf = async (
  observations: Ranked["observations"],
  {
    sheet,
    scale,
    sorted,
  }: { sheet: Sheet; scale: Scale | undefined; sorted: ReadonlyArray<number> },
): Promise<Drawing> => {
  const values = observations.map(({ country, value }) => ({ country, value }))
  const fill = { kind: "choropleth", values } as const

  const drawn = await draw({
    sheet: idOf(sheet),
    fill: scale === undefined ? fill : { ...fill, scale },
  })

  // A sheet draws every country on it, so a fill of countries never fails.
  if (!drawn.ok) throw new Error(drawn.issues.map(describe).join("\n"))

  // A band open at either end runs to the lowest or highest value shaded.
  const low = sorted[0] ?? 0
  const high = sorted.at(-1) ?? 0

  const key = (drawn.scene.legend?.bins ?? []).map((bin) => ({
    shade: bin.shade,
    low: bin.low ?? low,
    high: bin.high ?? high,
  }))

  return { sheet, scene: drawn.scene, key }
}

const drawn = new WeakMap<Ranked["observations"], Map<string, Promise<(year: Year) => Drawing>>>()

const drawAll = async (resolved: Ranked): Promise<(year: Year) => Drawing> => {
  const { countries, span } = resolved.view
  const sheet = sheetOf(countries)
  const sorted = resolved.observations.map(({ value }) => value).toSorted((a, b) => a - b)

  // A ranking of one year shades by rank.
  if (span === undefined) {
    const drawing = await drawingOf(resolved.observations, { sheet, scale: undefined, sorted })

    return () => drawing
  }

  // A ranking over time draws every year of its span at once, so moving
  // through the years never waits.
  const scale = breaks(sorted)

  const at = (year: Year) =>
    drawingOf(inYear(resolved, year).observations, { sheet, scale, sorted })

  const later = Array.from({ length: span.to - span.from }, (_, index) =>
    Year.make(span.from + index + 1),
  )

  const [first, rest] = await Promise.all([
    at(span.from),
    Promise.all(later.map(async (year) => [year, await at(year)] as const)),
  ])

  const all = new Map(rest)

  // A View's year lies inside its span.
  return (year) => all.get(year) ?? first
}

// Each year's map of a ranking, once its sheet has loaded. Each call for the
// same values, countries and years returns the same promise, as React's `use`
// needs.
export const drawings = (resolved: Ranked): Promise<(year: Year) => Drawing> => {
  const { countries, span, year } = resolved.view
  const id = JSON.stringify([countries, span ?? year])

  const byView =
    drawn.get(resolved.observations) ?? new Map<string, Promise<(year: Year) => Drawing>>()

  const drawing = byView.get(id) ?? drawAll(resolved)

  byView.set(id, drawing)
  drawn.set(resolved.observations, byView)

  return drawing
}
