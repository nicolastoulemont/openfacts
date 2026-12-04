import type { Country, Ranked, Year } from "@repo/domain"
import type { Border, Credit, Tone } from "@understudy-build/minimal-map-charts"
import { Match, Predicate } from "effect"
import { use, useId } from "react"
import { useTranslation } from "react-i18next"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import { derived, type Drawing, drawings, shares, step } from "./map.ts"
import { shading } from "./palette.ts"
import { useFormat } from "./useFormat.ts"

interface AreasProps {
  areas: ReadonlyArray<Border>
}

// Names on the main map and insets share pointer and keyboard behaviour.
const Areas = ({ areas }: AreasProps) =>
  areas.map((area) => (
    <TooltipTrigger
      key={area.code}
      payload={area.name}
      render={
        <path
          // An SVG path needs a role to expose the named area to assistive technology.
          // eslint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={area.name}
          tabIndex={0}
          d={area.path}
          fill="transparent"
          className="stroke-background focus:stroke-foreground focus:outline-none"
          strokeWidth={1.5}
        />
      }
    />
  ))

interface CreditNoteProps {
  credit: Credit
}

// Who drew the boundaries, under which licence, and where to get the adapted
// data when the licence asks for it.
const CreditNote = ({ credit }: CreditNoteProps) => {
  const { t } = useTranslation("explore")

  return (
    <p className="text-sm text-muted-foreground">
      <a href={credit.url} className="underline underline-offset-4">
        {t(($) => $["Boundaries: {{publisher}}, {{vintage}}."], {
          publisher: credit.publisher,
          vintage: credit.vintage,
        })}
      </a>{" "}
      <a href={credit.licenseUrl} className="underline underline-offset-4">
        {t(($) => $["{{license}}. Adapted for display."], { license: credit.license })}
      </a>
      {shares(credit) ? (
        <>
          {" "}
          <a href={derived} className="underline underline-offset-4">
            {t(($) => $["Download boundary data"])}
          </a>
        </>
      ) : null}
    </p>
  )
}

interface ScopeNoteProps {
  country: Country
}

const ScopeNote = ({ country }: ScopeNoteProps) => {
  const { t } = useTranslation("explore")

  const notes: Partial<Record<Country, string>> = {
    BWA: t(
      ($) =>
        $[
          "Shows ten districts and six urban areas. These geographic areas differ from the 31 local councils."
        ],
    ),
    CUW: t(
      ($) =>
        $[
          "Shows 61 census-viewer geozones. Land outside those polygons is shown for location only."
        ],
    ),
    FRO: t(($) => $["Shows six geographic regions."]),
    MAF: t(
      ($) =>
        $["Shows 14 statistical neighbourhoods, distinct from the six neighbourhood councils."],
    ),
    MAC: t(($) => $["Shows seven parishes and Cotai as statistical areas."]),
    MCO: t(
      ($) => $["Shows nine planning areas, including Monaco-Ville and Ravin Sainte-D\u00e9vote."],
    ),
    SSD: t(
      ($) => $["Shows ten states and two administrative areas. Abyei is shown for location only."],
    ),
    SYC: t(($) => $["Shows 26 districts. The Outer Islands are shown for location only."]),
    UKR: t(
      ($) =>
        $[
          "Borders show internationally recognized administrative areas, not territorial control. National data may cover a different territory."
        ],
    ),
    MAR: t(
      ($) => $["Western Sahara is shown for location only; the national value is not applied."],
    ),
    VGB: t(($) => $["Shows five island groups rather than electoral districts."]),
    TKM: t(($) => $["Shows five provinces and the independent cities of Ashgabat and Arkadag."]),
    RUS: t(
      ($) =>
        $[
          "Borders show internationally recognized administrative areas, not territorial control. National data may cover a different territory."
        ],
    ),
    ISL: t(($) => $["Shows eight statistical regions."]),
    NOR: t(($) => $["Shows 15 mainland counties. Svalbard and Jan Mayen are not included."]),
    PHL: t(
      ($) =>
        $["Shows 82 provinces, 38 independent cities, Pateros and the Special Geographic Area."],
    ),
    GEO: t(
      ($) =>
        $[
          "Borders show geography, not statistical coverage or territorial control. National data may exclude Abkhazia and South Ossetia."
        ],
    ),
    DZA: t(
      ($) =>
        $[
          "Shows 69 wilayas under the 2026 law. Transfer of powers continues through December 2026."
        ],
    ),
    KOR: t(($) => $["Shows 16 first-level units after the July 2026 Jeonnam-Gwangju merger."]),
    GBR: t(($) => $["Shows nine English regions, Scotland, Wales and Northern Ireland."]),
    IRL: t(($) => $["Shows 31 local authority areas."]),
    EST: t(($) => $["Shows 15 counties."]),
    GRC: t(($) => $["Shows 13 regions and the self-governed territory of Mount Athos."]),
    USA: t(($) => $["Shows the 50 states and Washington, DC. US territories are not shown."]),
    AUS: t(
      ($) =>
        $[
          "Shows six states, the Northern Territory, the Australian Capital Territory and Jervis Bay. External territories are not shown."
        ],
    ),
    NLD: t(
      ($) =>
        $[
          "Caribbean municipalities are shown for location only; the national value is not applied to them."
        ],
    ),
    NZL: t(
      ($) =>
        $[
          "Shows 16 regions and the Chatham Islands. Outlying island groups are context only. The Cook Islands, Niue and Tokelau are not included."
        ],
    ),
  }

  const note = notes[country]

  return note === undefined ? null : <p className="text-sm text-muted-foreground">{note}</p>
}

interface RegionsNoteProps {
  drawing: Drawing
}

// A country's map draws its regions in the national colour, so the note says
// what the borders show and that the colour is not theirs.
const RegionsNote = ({ drawing }: RegionsNoteProps) => {
  const { t } = useTranslation("explore")
  const { sheet, scene } = drawing

  if (!Predicate.isTagged(sheet, "Country")) return null

  // The regions' credit comes last, after any for the country's outline.
  const kind = scene.credits.at(-1)?.kind

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {t(($) => $["Borders show regions. Colour shows the national value, not regional values."])}
        {kind === "Statistical" ? <> {t(($) => $["Statistical regions"])}.</> : null}
        {kind === "Geographic" ? <> {t(($) => $["Geographic areas"])}.</> : null}
        {scene.insets.length > 0 ? <> {t(($) => $["Insets use different scales."])}</> : null}
      </p>
      <ScopeNote country={sheet.country} />
    </>
  )
}

interface RankingMapProps {
  // Every year of a ranking over time, or its one year.
  resolved: Ranked
  // The year shown, inside the span of a ranking over time.
  year?: Year | undefined
}

// A map shaded by rank, or for a map over time by value on bands fixed across
// its span, with a key of each shade's values. A supported country gets its
// own map; comparisons use the first region holding every country, else the
// world. An indicator with a direction shades from green for better to red
// for worse, and its key says which way is better. It suspends while that
// map's outlines load. A country without a value, or not asked for, stays
// blank; the land around a region is fainter still. A note names the
// countries too small to draw; the data table lists every value. Every map
// credits who drew its boundaries.
export const RankingMap = ({ resolved, year = resolved.view.year }: RankingMapProps) => {
  const { phrase } = useFormat()

  const { formatValue, countryName, formatCompact } = useFormat()

  const { t } = useTranslation("explore")

  const caption = useId()
  const drawing = use(drawings(resolved))(year)
  const { sheet, scene, key } = drawing

  const paint = shading(resolved.direction)
  const better = phrase(resolved.direction)

  const fillOf = (tone: Tone) =>
    tone.kind === "shade" || tone.kind === "middle" ? paint(step(tone)) : "var(--border)"

  const valueOf = (value: number | undefined) =>
    value === undefined ? t(($) => $["No data"]) : formatValue(value)

  const national = Predicate.isTagged(sheet, "Country") ? sheet.country : undefined
  const values = new Map(scene.rows.map((row) => [row.country, row.value]))
  const onMap = new Set(scene.borders.map((area) => area.code))

  return (
    <figure className="flex flex-col gap-3" aria-labelledby={caption}>
      <figcaption id={caption} className="sr-only">
        {t(($) => $["{{value1}} {{value2}} countries by {{value3}}{{value4}}"], {
          value1: Match.valueTags(sheet, {
            Country: ({ country }) =>
              t(($) => $["Map of {{region}}"], { region: countryName(country) }),
            Region: ({ region }) => t(($) => $["Map of {{region}}"], { region: region.name }),
            World: () => t(($) => $["World map"]),
          }),
          value2:
            resolved.view.span === undefined ? t(($) => $["ranking"]) : t(($) => $["shading"]),
          value3: resolved.title,
          value4: better === undefined ? "" : `, ${better.toLowerCase()}`,
        })}
      </figcaption>
      {/* One tooltip, opened by whichever shape the pointer rests on and
          following it, shows that shape's label: its country and value. */}
      <Tooltip<string> trackCursorAxis="both">
        {({ payload }) => (
          <>
            <svg
              viewBox={`0 0 ${scene.width} ${scene.height}`}
              className="h-auto max-h-[70svh] w-full"
              aria-hidden={national === undefined ? true : undefined}
              role={national === undefined ? undefined : "group"}
              aria-label={national === undefined ? undefined : countryName(national)}
            >
              <path d={scene.land} className="fill-muted/60" />
              {scene.shapes.map((outline) => {
                const label = `${countryName(outline.country)}: ${valueOf(outline.value)}`

                return (
                  <TooltipTrigger
                    key={outline.country}
                    payload={label}
                    render={
                      <path
                        aria-label={label}
                        d={outline.path}
                        className="stroke-background motion-safe:transition-[fill] motion-safe:duration-500"
                        fill={fillOf(outline.tone)}
                        strokeWidth={0.5}
                      />
                    }
                  />
                )
              })}
              <Areas areas={scene.borders} />
            </svg>
            {scene.insets.length > 0 ? (
              <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {scene.insets.map((inset) => {
                  const value =
                    inset.tone.kind === "context"
                      ? t(($) => $["Location only; national value not applied."])
                      : valueOf(values.get(inset.country))

                  const label = `${inset.name}, ${countryName(inset.country)}: ${value}`

                  // An inset that enlarges areas the main map also draws
                  // names only the areas it alone holds.
                  const own = inset.borders.filter((area) => !onMap.has(area.code))
                  const enlarged = inset.borders.filter((area) => onMap.has(area.code))

                  return (
                    <li
                      key={inset.name}
                      className="flex flex-col gap-1 text-xs text-muted-foreground"
                    >
                      <svg
                        viewBox={`0 0 ${inset.width} ${inset.height}`}
                        className="h-auto w-full rounded-sm border"
                        aria-hidden={own.length === 0 ? true : undefined}
                        role={own.length === 0 ? undefined : "group"}
                        aria-label={own.length === 0 ? undefined : inset.name}
                      >
                        <TooltipTrigger
                          payload={label}
                          render={
                            <path
                              aria-label={label}
                              d={inset.path}
                              stroke={
                                inset.borders.length === 0 && national !== undefined
                                  ? "var(--border)"
                                  : undefined
                              }
                              strokeWidth={1.5}
                              fill={fillOf(inset.tone)}
                            />
                          }
                        />
                        {enlarged.map((area) => (
                          <path
                            key={area.code}
                            d={area.path}
                            fill="transparent"
                            className="stroke-background"
                            strokeWidth={1.5}
                          />
                        ))}
                        <Areas areas={own} />
                      </svg>
                      {inset.name}
                    </li>
                  )
                })}
              </ul>
            ) : null}
            <TooltipContent>{payload}</TooltipContent>
          </>
        )}
      </Tooltip>
      <RegionsNote drawing={drawing} />
      {scene.credits.map((credit) => (
        <CreditNote key={`${credit.publisher} ${credit.vintage}`} credit={credit} />
      ))}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {better === undefined ? null : <li className="text-foreground">{better}</li>}
        {key.map(({ shade, low, high }) => (
          <li key={step(shade)} className="flex items-center gap-1.5">
            <span
              className="size-3 rounded-sm"
              style={{ background: paint(step(shade)) }}
              aria-hidden
            />
            {low === high ? formatCompact(low) : `${formatCompact(low)}–${formatCompact(high)}`}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-border" aria-hidden />
          {t(($) => $["No data"])}
        </li>
      </ul>
      {scene.missing.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(($) => $["Too small to show on this map: {{value}}."], {
            value: scene.missing.map(countryName).join(", "),
          })}
        </p>
      ) : null}
    </figure>
  )
}
