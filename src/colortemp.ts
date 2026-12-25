import { type Mode, onModeChange, savedMode } from "./mode"
import { type Place, sunElevation } from "./sun"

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

interface Anchor {
  event: SolarEvent
  elevation: number
  kelvin: number
}

// The curve's events, highest first
function anchors(curve: Curve): Anchor[] {
  return Object.entries(curve)
    .map(([event, kelvin]) => ({
      event: event as SolarEvent,
      elevation: solarEvents[event as SolarEvent],
      kelvin: kelvin as number,
    }))
    .sort((a, b) => b.elevation - a.elevation)
}

export function curveTemperature(curve: Curve, elevation: number): number {
  const all = anchors(curve)
  const highest = all[0]
  const lowest = all[all.length - 1]
  if (!highest || !lowest) return neutral
  if (elevation >= highest.elevation) return highest.kelvin
  if (elevation <= lowest.elevation) return lowest.kelvin

  const below = all.findIndex((anchor) => anchor.elevation <= elevation)
  const upper = all[below - 1] as Anchor
  const lower = all[below] as Anchor
  const along = (upper.elevation - elevation) / (upper.elevation - lower.elevation)
  return 1_000_000 / (mireds(upper.kelvin) + along * (mireds(lower.kelvin) - mireds(upper.kelvin)))
}

const eventNames: Record<SolarEvent, { setting: string; rising: string }> = {
  goldenHour: { setting: "golden hour", rising: "golden hour" },
  sunset: { setting: "sunset", rising: "sunrise" },
  civilDusk: { setting: "civil dusk", rising: "civil dawn" },
  nauticalDusk: { setting: "nautical dusk", rising: "nautical dawn" },
  astronomicalDusk: { setting: "astronomical dusk", rising: "astronomical dawn" },
}

const eventName = (event: SolarEvent, rising: boolean): string =>
  rising ? eventNames[event].rising : eventNames[event].setting

export interface Crossing {
  event: string
  elevation: number
  kelvin: number
}

// The curve's events the sun reached on its way from one height to the next, in the order it reached them
export function crossings(curve: Curve, from: number, to: number): Crossing[] {
  const rising = to > from
  const reached = (elevation: number): boolean =>
    rising ? from < elevation && elevation <= to : to <= elevation && elevation < from
  const passed = anchors(curve).filter(({ elevation }) => reached(elevation))
  return (rising ? passed.reverse() : passed).map(({ event, elevation, kelvin }) => ({
    event: eventName(event, rising),
    elevation,
    kelvin,
  }))
}

export function whereOnCurve(curve: Curve, elevation: number, rising: boolean): string {
  const all = anchors(curve)
  const highest = all[0]
  const lowest = all[all.length - 1]
  if (!highest || !lowest) return "on a curve with no events"
  if (elevation >= highest.elevation) return `above ${eventName(highest.event, rising)}`
  if (elevation <= lowest.elevation) return `below ${eventName(lowest.event, rising)}`

  const below = all.findIndex((anchor) => anchor.elevation <= elevation)
  const upper = eventName((all[below - 1] as Anchor).event, rising)
  const lower = eventName((all[below] as Anchor).event, rising)
  return rising ? `between ${lower} and ${upper}` : `between ${upper} and ${lower}`
}

const majorStepMireds = 10

export function isMajorStep(fromKelvin: number, toKelvin: number): boolean {
  return Math.abs(mireds(toKelvin) - mireds(fromKelvin)) >= majorStepMireds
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

const isCoordinate = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Math.abs(value) <= limit

// Null for anything that isn't a place: whatever is saved outlives the version of the config that saved it
export function toPlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null) return null
  const { latitude, longitude } = value as Record<string, unknown>
  return isCoordinate(latitude, 90) && isCoordinate(longitude, 180) ? { latitude, longitude } : null
}

const placeSetting = "colortemp.place"
const tickSeconds = 60
const modeFadeSeconds = 20
const helperRestarts = 3

// Where Location Services last put the Mac, saved so that a start before the first fix still has a place
function currentPlace(): Place | null {
  const fix = hs.location.get()
  if (!fix) return toPlace(hs.userdefaults.get(placeSetting))
  const place = { latitude: fix.latitude, longitude: fix.longitude }
  hs.userdefaults.set(placeSetting, place)
  return place
}

// Has a helper hold the curve's white point on every screen, or neutral in media mode
export function startColorTemperature(curve: Curve): void {
  const helperPath = `${hs.appinfo.configDir}/out/gamma`
  if (!hs.fs.exists(helperPath)) throw new Error(`no helper at ${helperPath}: run npm run build`)

  let helper: HSTask | null = null
  let restartsLeft = helperRestarts
  let shuttingDown = false
  let loggedKelvin: number | null = null
  let lastElevation: number | null = null
  let saidNoPlace = false

  const log = (message: string): void => console.log(`Colour temperature: ${message}`)
  const degrees = (elevation: number): string => `${Number(elevation.toFixed(1))}°`

  // A fade with a cause is a fast one, from a start, a mode change or a wake; without, it is the curve's own minute
  const update = (fadeSeconds: number, cause?: string): void => {
    const place = currentPlace()
    if (!place) {
      if (!saidNoPlace) console.error("Colour temperature: no location yet, so the screens stay neutral")
      saidNoPlace = true
      return
    }
    saidNoPlace = false

    const now = new Date()
    const elevation = sunElevation(now, place)
    const rising = elevation > sunElevation(new Date(now.getTime() - 60_000), place)
    const kelvin = Math.round(targetTemperature(savedMode(), curve, elevation))

    if (lastElevation !== null) {
      for (const crossing of crossings(curve, lastElevation, elevation)) {
        log(`sun reached ${crossing.event} (${degrees(crossing.elevation)}), where the curve is ${crossing.kelvin}K`)
      }
    }
    lastElevation = elevation

    const where = `sun ${degrees(elevation)}, ${whereOnCurve(curve, elevation, rising)}`
    if (cause) {
      log(`${cause}: ${kelvin}K over ${fadeSeconds} s; ${where}`)
      loggedKelvin = kelvin
    } else if (loggedKelvin === null || isMajorStep(loggedKelvin, kelvin)) {
      log(`${kelvin}K; ${where}`)
      loggedKelvin = kelvin
    }

    helper?.sendInput(helperLine(whitePoint(kelvin), fadeSeconds))
  }

  const startHelper = (): void => {
    helper = hs.task.create(
      helperPath,
      [],
      (exitCode, exitReason, error) => {
        helper = null
        if (shuttingDown) return
        const why = `the helper stopped (${exitReason}, ${exitCode}${error ? `, ${error}` : ""})`
        if (restartsLeft === 0) {
          console.error(`Colour temperature: ${why}, and has been restarted too often, so the screens stay neutral`)
          return
        }
        restartsLeft -= 1
        console.error(`Colour temperature: ${why}; restarting it`)
        hs.timer.doAfter(1, () => {
          startHelper()
          update(modeFadeSeconds, "helper restarted")
        })
      },
      null,
      (_stream, data) => log(data.trim()),
    ).start()
  }

  startHelper()
  update(modeFadeSeconds, "started")
  hs.timer.doEvery(tickSeconds, () => update(tickSeconds))
  onModeChange((mode) => update(modeFadeSeconds, mode ? `${mode} mode` : "no mode"))
  // Asleep, the sun may have set and risen again, so its last height says nothing about what it passed
  hs.power.on("systemDidWake", () => {
    lastElevation = null
    update(modeFadeSeconds, "woke")
  })

  // Closing its input has the helper give the screens back their own tables, before the next config starts another
  hs.onShutdown = () => {
    shuttingDown = true
    helper?.closeInput()
    helper?.blockUntilExit(2)
  }
}
