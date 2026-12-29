import { type After, createDelay } from "../delay"
import type { Dial, OwnState } from "./decklayers"

export interface OwnStateKeeper {
  current: () => OwnState
  // The dial that is turning
  turned: () => Dial | null
  touch: (held: boolean) => void
  turn: (dial: Dial) => void
  forget: () => void
  // What the Mac says of its screens and its lock
  power: (change: Partial<Power>) => void
  // Works the state out again, for when a timer may have missed its time
  refresh: () => void
}

interface Power {
  asleep: boolean
  locked: boolean
}

// What has happened to the deck, which its state at any time follows from
interface Past extends Power {
  touchedAt: number | null
  held: boolean
  lastTurn: { at: number; dial: Dial } | null
}

const untouched = { touchedAt: null, held: false, lastTurn: null }

const lingerMs = 1000
const quietAfterMs = 2 * 60 * 1000

function stateAt(now: number, { touchedAt, held, lastTurn, asleep, locked }: Past): OwnState & { turned: Dial | null } {
  const since = (at: number | null): number => (at === null ? Infinity : now - at)
  const turning = since(lastTurn?.at ?? null) < lingerMs

  return {
    touched: held || since(touchedAt) < lingerMs,
    turning,
    turned: turning && lastTurn ? lastTurn.dial : null,
    quiet: !held && since(touchedAt) >= quietAfterMs,
    dark: asleep || locked,
  }
}

// The times at which the state changes by itself
function changesOf({ touchedAt, held, lastTurn }: Past): number[] {
  return [
    ...(held || touchedAt === null ? [] : [touchedAt + lingerMs, touchedAt + quietAfterMs]),
    ...(lastTurn ? [lastTurn.at + lingerMs] : []),
  ]
}

// Works the deck's own state out from when it was last touched and turned, and tells of each change in it
export function createOwnState(onChange: () => void, now: () => number = Date.now, after?: After): OwnStateKeeper {
  let past: Past = { ...untouched, asleep: false, locked: false }
  let told = stateAt(now(), past)
  const nextChange = createDelay(after)

  const settle = (): void => {
    const ahead = changesOf(past).filter((at) => at > now())
    // Before the change is told, so that a failure there doesn't keep the state from changing again
    if (ahead.length > 0) nextChange.start((Math.min(...ahead) - now()) / 1000, settle)
    else nextChange.cancel()

    const state = stateAt(now(), past)
    const changed = Object.entries(state).some(([name, value]) => told[name as keyof typeof state] !== value)
    told = state
    if (changed) onChange()
  }

  const record = (change: Partial<Past>): void => {
    past = { ...past, ...change }
    settle()
  }

  return {
    current: () => {
      const { turned: _, ...state } = stateAt(now(), past)
      return state
    },
    turned: () => stateAt(now(), past).turned,
    touch: (held) => record({ touchedAt: now(), held }),
    turn: (dial) => record({ lastTurn: { at: now(), dial } }),
    forget: () => record(untouched),
    power: record,
    refresh: settle,
  }
}
