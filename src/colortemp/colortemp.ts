import { crossings, type Curve, curveTemperature, type EventTemperatures, toCurve, whereOnCurve } from "./curve"
import { createFader } from "./fade"
import { type Mode, onModeChange, savedMode } from "../mode"
import { type Place, sunElevation } from "./sun"
import { isMajorStep, neutral } from "./temperature"

export function targetTemperature(mode: Mode | null, curve: Curve, elevation: number): number {
  return mode === "media" ? neutral : curveTemperature(curve, elevation)
}

interface WhitePoint {
  red: number
  green: number
  blue: number
}

// Tanner Helland's fit to the color of a black body, in 0–255, for temperatures up to neutral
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

const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Math.abs(value) <= limit

// Null for anything that isn't a place: whatever is saved outlives the version of the config that saved it
export function toPlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null) return null
  const { latitude, longitude } = value as Record<string, unknown>
  return isCoordinate(latitude, 90) && isCoordinate(longitude, 180) ? { latitude, longitude } : null
}

type Cause = { event: "start" | "wake" | "location" } | { event: "mode"; mode: Mode | null }

// What an update is put down to, undefined when it is only the curve's own minute.
// The first location can come long after the start, when the curve is already far from neutral.
export function fadeCause(cause: Cause | undefined, hadNoPlace: boolean): Cause | undefined {
  return cause ?? (hadNoPlace ? { event: "location" } : undefined)
}

const fastFadeSeconds = 5

// How long an update takes to show. A start is shown at once: a reload has just reset the screens to neutral,
// and a fade from there would draw that out.
export function fadeSeconds(cause: Cause | undefined): number {
  return cause === undefined || cause.event === "start" ? 0 : fastFadeSeconds
}

interface Sun {
  elevation: number
  rising: boolean
}

interface Update {
  // Undefined for the curve's own minute
  cause?: Cause | undefined
  kelvin: number
  sun: Sun
}

interface Journal {
  note: (update: Update) => void
  // Has the next update pass no events, whatever the sun did before it
  forgetSun: () => void
}

const eventTexts = { start: "started", wake: "woke", location: "located" }

function causeText(cause: Cause): string {
  if (cause.event === "mode") return cause.mode ? `${cause.mode} mode` : "no mode"
  return eventTexts[cause.event]
}

const degrees = (elevation: number): string => `${Number(elevation.toFixed(1))}°`

// Logs the events that the sun reaches, and each update that has a cause or adds up to a major step
export function createJournal(curve: Curve, log: (message: string) => void): Journal {
  let loggedKelvin: number | null = null
  let lastElevation: number | null = null

  const noteCrossings = (elevation: number): void => {
    for (const crossing of crossings(curve, lastElevation ?? elevation, elevation)) {
      log(`sun reached ${crossing.event} (${degrees(crossing.elevation)}), where the curve is ${crossing.kelvin}K`)
    }
    lastElevation = elevation
  }

  return {
    note: ({ cause, kelvin, sun: { elevation, rising } }) => {
      noteCrossings(elevation)
      if (!cause && loggedKelvin !== null && !isMajorStep(loggedKelvin, kelvin)) return

      const seconds = fadeSeconds(cause)
      const shown = cause
        ? `${causeText(cause)}: ${kelvin}K ${seconds === 0 ? "at once" : `over ${seconds} s`}`
        : `${kelvin}K`
      log(`${shown}; sun ${degrees(elevation)}, ${whereOnCurve(curve, elevation, rising)}`)
      loggedKelvin = kelvin
    },
    forgetSun: () => {
      lastElevation = null
    },
  }
}

const placeSetting = "colortemp.place"
const tickSeconds = 60

// Where Location Services last put the Mac, saved so that a start before the first fix still has a place
function currentPlace(): Place | null {
  const fix = hs.location.get()
  if (!fix) return toPlace(hs.userdefaults.get(placeSetting))
  const place = { latitude: fix.latitude, longitude: fix.longitude }
  hs.userdefaults.set(placeSetting, place)
  return place
}

function sunOver(place: Place): Sun {
  const now = new Date()
  const elevation = sunElevation(now, place)
  return { elevation, rising: elevation > sunElevation(new Date(now.getTime() - 60_000), place) }
}

// Gives every screen a temperature's white point. A screen that keeps refusing is reported once.
function screenTinter(): (kelvin: number) => void {
  const refusing = new Set<string>()

  return (kelvin) => {
    const white = whitePoint(kelvin)
    for (const screen of hs.screen.all()) {
      if (screen.setGamma(white)) {
        refusing.delete(screen.uuid)
        continue
      }
      if (!refusing.has(screen.uuid)) console.error(`Color temperature: ${screen.name} refused its white point`)
      refusing.add(screen.uuid)
    }
  }
}

// Holds the curve's white point on every screen, or neutral in media mode
export function startColorTemperature(temperatures: EventTemperatures): void {
  const curve = toCurve(temperatures)
  const fader = createFader(screenTinter(), (seconds, step) => hs.timer.doEvery(seconds, step))
  const journal = createJournal(curve, (message) => console.log(`Color temperature: ${message}`))
  let saidNoPlace = false

  // Without a trigger it is the curve's own minute, too small a change to see, so it is shown at once
  const update = (trigger?: Cause): void => {
    const place = currentPlace()
    if (!place) {
      if (!saidNoPlace) console.error("Color temperature: no location yet, so the screens stay neutral")
      saidNoPlace = true
      return
    }
    const cause = fadeCause(trigger, saidNoPlace)
    saidNoPlace = false

    const sun = sunOver(place)
    const kelvin = Math.round(targetTemperature(savedMode(), curve, sun.elevation))
    journal.note({ cause, kelvin, sun })
    if (cause) fader.fadeTo(kelvin, fadeSeconds(cause))
    else fader.follow(kelvin)
  }

  update({ event: "start" })
  hs.timer.doEvery(tickSeconds, () => update())
  onModeChange((mode) => update({ event: "mode", mode }))
  // Asleep, the sun may have set and risen again, so its last height says nothing about what it passed
  hs.power.on("systemDidWake", () => {
    journal.forgetSun()
    update({ event: "wake" })
  })
}
