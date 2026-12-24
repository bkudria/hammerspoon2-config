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
  let lastKelvin: number | null = null
  let saidNoPlace = false

  const update = (fadeSeconds: number): void => {
    const place = currentPlace()
    if (!place) {
      if (!saidNoPlace) console.error("Colour temperature: no location yet, so the screens stay neutral")
      saidNoPlace = true
      return
    }
    saidNoPlace = false
    const kelvin = Math.round(targetTemperature(savedMode(), curve, sunElevation(new Date(), place)))
    if (kelvin !== lastKelvin) console.log(`Colour temperature: ${kelvin}K over ${fadeSeconds} s`)
    lastKelvin = kelvin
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
          update(modeFadeSeconds)
        })
      },
      null,
      (_stream, data) => console.log(`Colour temperature: ${data.trim()}`),
    ).start()
  }

  startHelper()
  update(modeFadeSeconds)
  hs.timer.doEvery(tickSeconds, () => update(tickSeconds))
  onModeChange(() => update(modeFadeSeconds))
  hs.power.on("systemDidWake", () => update(modeFadeSeconds))

  // Closing its input has the helper give the screens back their own tables, before the next config starts another
  hs.onShutdown = () => {
    shuttingDown = true
    helper?.closeInput()
    helper?.blockUntilExit(2)
  }
}
