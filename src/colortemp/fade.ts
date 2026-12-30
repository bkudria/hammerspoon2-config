import { createForwardClock } from "../forwardclock"
import { neutral, temperatureBetween } from "./temperature"

// A move from one temperature to another, starting at a moment in milliseconds
interface Fade {
  fromKelvin: number
  toKelvin: number
  start: number
  seconds: number
}

export function isFadeOver(fade: Fade, now: number): boolean {
  return now - fade.start >= fade.seconds * 1000
}

export function fadeTemperature(fade: Fade, now: number): number {
  if (isFadeOver(fade, now)) return fade.toKelvin
  const along = Math.max(0, (now - fade.start) / (fade.seconds * 1000))
  return temperatureBetween(fade.fromKelvin, fade.toKelvin, along)
}

interface Fader {
  fadeTo: (kelvin: number, seconds: number) => void
  // Shows the temperature at once, or leaves a fade that is under way to finish there
  follow: (kelvin: number) => void
}

const fadeStepSeconds = 1 / 30

export function createFader(
  show: (kelvin: number) => void,
  every: (seconds: number, step: () => void) => { stop: () => void },
  clock?: () => number,
): Fader {
  const now = createForwardClock(clock)
  // Hammerspoon 2 gives the screens back their own colors as the config starts, so they begin neutral
  let fade: Fade = { fromKelvin: neutral, toKelvin: neutral, start: 0, seconds: 0 }
  let timer: { stop: () => void } | null = null

  const stop = (): void => {
    timer?.stop()
    timer = null
  }

  const step = (): void => {
    const at = now()
    // Before the last temperature is shown, so that a failure there doesn't leave the timer running
    if (isFadeOver(fade, at)) stop()
    show(fadeTemperature(fade, at))
  }

  // Steps through a fade to the same temperature too: after a wake, a screen that comes back late may miss the first steps
  const fadeTo = (kelvin: number, seconds: number): void => {
    const start = now()
    fade = { fromKelvin: fadeTemperature(fade, start), toKelvin: kelvin, start, seconds }
    stop()
    if (seconds === 0) show(kelvin)
    else timer = every(fadeStepSeconds, step)
  }

  return {
    fadeTo,
    follow: (kelvin) => {
      if (isFadeOver(fade, now())) fadeTo(kelvin, 0)
      else fade = { ...fade, toKelvin: kelvin }
    },
  }
}
