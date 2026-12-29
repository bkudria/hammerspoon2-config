import { neutral, temperatureBetween } from "./temperature"

// Each event is the sun's elevation in degrees as it happens, and what it is called as the sun sets and as it rises
const solarEvents = {
  goldenHour: { elevation: 6, setting: "golden hour", rising: "golden hour" },
  sunset: { elevation: -0.833, setting: "sunset", rising: "sunrise" },
  civilDusk: { elevation: -6, setting: "civil dusk", rising: "civil dawn" },
  nauticalDusk: { elevation: -12, setting: "nautical dusk", rising: "nautical dawn" },
  astronomicalDusk: { elevation: -18, setting: "astronomical dusk", rising: "astronomical dawn" },
}

type SolarEvent = keyof typeof solarEvents

const eventName = (event: SolarEvent, rising: boolean): string => solarEvents[event][rising ? "rising" : "setting"]

// The color temperature, in kelvin, as the sun passes each event
export type EventTemperatures = Partial<Record<SolarEvent, number>>

interface Anchor {
  event: SolarEvent
  elevation: number
  kelvin: number
}

// Highest first
export type Curve = Anchor[]

export function toCurve(temperatures: EventTemperatures): Curve {
  return Object.entries(temperatures)
    .map(([event, kelvin]) => ({
      event: event as SolarEvent,
      elevation: solarEvents[event as SolarEvent].elevation,
      kelvin,
    }))
    .sort((a, b) => b.elevation - a.elevation)
}

interface Surroundings {
  upper: Anchor | undefined
  lower: Anchor | undefined
}

// The anchors either side of an elevation. From the highest up there is none above, and from the lowest down none below.
function anchorsAround(curve: Curve, elevation: number): Surroundings {
  const highest = curve[0]
  const lowest = curve[curve.length - 1]
  if (!highest || elevation >= highest.elevation) return { upper: undefined, lower: highest }
  if (!lowest || elevation <= lowest.elevation) return { upper: lowest, lower: undefined }

  const below = curve.findIndex((anchor) => anchor.elevation <= elevation)
  return { upper: curve[below - 1], lower: curve[below] }
}

export function curveTemperature(curve: Curve, elevation: number): number {
  const { upper, lower } = anchorsAround(curve, elevation)
  if (!upper || !lower) return (upper ?? lower)?.kelvin ?? neutral
  const along = (upper.elevation - elevation) / (upper.elevation - lower.elevation)
  return temperatureBetween(upper.kelvin, lower.kelvin, along)
}

interface Crossing {
  event: string
  elevation: number
  kelvin: number
}

// The curve's events the sun reached on its way from one height to the next, in the order it reached them
export function crossings(curve: Curve, from: number, to: number): Crossing[] {
  const rising = to > from
  const reached = (elevation: number): boolean =>
    rising ? from < elevation && elevation <= to : to <= elevation && elevation < from
  const passed = curve.filter(({ elevation }) => reached(elevation))
  return (rising ? passed.reverse() : passed).map(({ event, elevation, kelvin }) => ({
    event: eventName(event, rising),
    elevation,
    kelvin,
  }))
}

export function whereOnCurve(curve: Curve, elevation: number, rising: boolean): string {
  const { upper, lower } = anchorsAround(curve, elevation)
  const above = upper && eventName(upper.event, rising)
  const below = lower && eventName(lower.event, rising)
  if (above && below) return rising ? `between ${below} and ${above}` : `between ${above} and ${below}`
  if (below) return `above ${below}`
  if (above) return `below ${above}`
  return "on a curve with no events"
}
