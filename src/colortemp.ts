import type { Mode } from "./mode"

// Each event is the sun's elevation in degrees as it happens; the morning passes the same ones in reverse
const solarEvents = {
  goldenHour: 6,
  sunset: -0.833,
  civilDusk: -6,
  nauticalDusk: -12,
  astronomicalDusk: -18,
}

type SolarEvent = keyof typeof solarEvents

// The colour temperature, in kelvin, as the sun passes each event
export type Curve = Partial<Record<SolarEvent, number>>

export const neutral = 6500

const mireds = (kelvin: number): number => 1_000_000 / kelvin

export function curveTemperature(curve: Curve, elevation: number): number {
  const anchors = Object.entries(curve)
    .map(([event, kelvin]) => ({ elevation: solarEvents[event as SolarEvent], kelvin: kelvin as number }))
    .sort((a, b) => b.elevation - a.elevation)

  const highest = anchors[0]
  const lowest = anchors[anchors.length - 1]
  if (!highest || !lowest) return neutral
  if (elevation >= highest.elevation) return highest.kelvin
  if (elevation <= lowest.elevation) return lowest.kelvin

  const below = anchors.findIndex((anchor) => anchor.elevation <= elevation)
  const upper = anchors[below - 1] as (typeof anchors)[number]
  const lower = anchors[below] as (typeof anchors)[number]
  const along = (upper.elevation - elevation) / (upper.elevation - lower.elevation)
  return 1_000_000 / (mireds(upper.kelvin) + along * (mireds(lower.kelvin) - mireds(upper.kelvin)))
}

export function targetTemperature(mode: Mode | null, curve: Curve, elevation: number): number {
  return mode === "media" ? neutral : curveTemperature(curve, elevation)
}

export interface WhitePoint {
  red: number
  green: number
  blue: number
}

// Tanner Helland's fit to the colour of a black body, in 0–255, for temperatures up to neutral
function blackBody(kelvin: number): WhitePoint {
  const hundreds = kelvin / 100
  return {
    red: 255,
    green: 99.4708025861 * Math.log(hundreds) - 161.1195681661,
    blue: hundreds <= 19 ? 0 : 138.5177312231 * Math.log(hundreds - 10) - 305.0447927307,
  }
}

const clampToUnit = (value: number): number => Math.min(1, Math.max(0, value))

// Each channel's share of full output, scaled so that neutral leaves the screens as they are
export function whitePoint(kelvin: number): WhitePoint {
  if (kelvin >= neutral) return { red: 1, green: 1, blue: 1 }
  const white = blackBody(neutral)
  const warm = blackBody(kelvin)
  return {
    red: clampToUnit(warm.red / white.red),
    green: clampToUnit(warm.green / white.green),
    blue: clampToUnit(warm.blue / white.blue),
  }
}

export function helperLine({ red, green, blue }: WhitePoint, fadeSeconds: number): string {
  return `${red.toFixed(4)} ${green.toFixed(4)} ${blue.toFixed(4)} ${fadeSeconds}\n`
}
