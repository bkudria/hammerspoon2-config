import { reportError } from "./report"

// What a level reads as: from 0 to 100, and whether it is muted where it can be
export interface Reading {
  value: number
  muted?: boolean
}

// A quantity that can be turned up and down, such as the volume. Whoever changes it, every listener hears.
export interface Level {
  // Null when it is not known, or its device has none
  reading: () => Reading | null
  change: (by: number) => void
  watch: (listener: () => void) => void
}

interface Source {
  name: string
  read: () => Reading | null | Promise<Reading | null>
  write: (reading: Reading) => void | Promise<void>
  // Calls refresh whenever the device may have changed
  observe: (refresh: () => void) => void
  reportFailure?: (message: string) => void
}

export function turned(reading: Reading, by: number): Reading {
  const value = Math.min(100, Math.max(0, reading.value + by))
  return reading.muted && by > 0 ? { value, muted: false } : { ...reading, value }
}

const same = (a: Reading | null, b: Reading | null): boolean => a?.value === b?.value && a?.muted === b?.muted

interface Audience {
  // Answers whether it is the first
  add: (listener: () => void) => boolean
  // Calls the listeners when the reading is not the one they were last told of
  tell: () => void
}

function createAudience(
  name: string,
  reading: () => Reading | null,
  reportFailure: (message: string) => void,
): Audience {
  const listeners: (() => void)[] = []
  let told: Reading | null = null

  return {
    add: (listener) => listeners.push(listener) === 1,
    tell: () => {
      if (same(told, reading())) return
      told = reading()
      for (const listener of listeners) {
        try {
          listener()
        } catch (error) {
          reportFailure(`A listener of ${name} failed: ${error}`)
        }
      }
    },
  }
}

interface Device {
  // Null when it can't be read
  read: () => Promise<Reading | null>
  // Whether it was written
  write: (reading: Reading) => Promise<boolean>
}

// Reports each write that fails, but a read that keeps failing only once
function reportingDevice({ name, read, write }: Source, reportFailure: (message: string) => void): Device {
  let readFailing = false

  return {
    read: async () => {
      try {
        const found = await read()
        readFailing = false
        return found
      } catch (error) {
        if (!readFailing) reportFailure(`Could not read ${name}: ${error}`)
        readFailing = true
        return null
      }
    },
    write: async (reading) => {
      try {
        await write(reading)
        return true
      } catch (error) {
        reportFailure(`Could not set ${name}: ${error}`)
        return false
      }
    },
  }
}

// The device owns the value. While a turn is on its way to a slow device, the level shows what was asked for.
export function createLevel(source: Source): Level {
  const { name, observe, reportFailure = reportError } = source
  const device = reportingDevice(source, reportFailure)
  let actual: Reading | null = null
  let target: Reading | null = null
  let writing = false
  let refreshing = false
  let refreshAgain = false

  const reading = (): Reading | null => target ?? actual
  const { add, tell } = createAudience(name, reading, reportFailure)

  const refresh = async (): Promise<void> => {
    refreshAgain = true
    if (refreshing || writing) return
    refreshing = true
    while (refreshAgain) {
      refreshAgain = false
      const found = await device.read()
      // A turn that began during the read knows better, and reads again once it is written
      if (target === null) actual = found
    }
    refreshing = false
    tell()
  }

  // One write at a time, so the turns made during one are written together after it
  const writeTarget = async (): Promise<void> => {
    if (writing) return
    writing = true
    while (target) {
      const asked: Reading = target
      const written = await device.write(asked)
      if (written && target !== asked) continue

      const kept = await device.read()
      if (written && target !== asked) continue
      actual = kept
      target = null
    }
    writing = false
    tell()
  }

  return {
    reading,
    change: (by) => {
      const from = reading()
      if (!from) return
      target = turned(from, by)
      tell()
      void writeTarget()
    },
    watch: (listener) => {
      if (!add(listener)) return
      observe(() => void refresh())
      void refresh()
    },
  }
}
