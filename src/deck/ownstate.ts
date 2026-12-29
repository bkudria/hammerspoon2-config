import { type After, createDelay } from "../delay"
import type { Dial, OwnState } from "./decklayers"

export interface OwnStateKeeper {
  current: () => OwnState
  // The dial that is turning
  turned: () => Dial | null
  touch: (held: boolean) => void
  turn: (dial: Dial) => void
  forget: () => void
  // Works the state out again, for when a timer may have missed its time
  refresh: () => void
}

const lingerMs = 1000
const quietAfterMs = 2 * 60 * 1000

// Works the deck's own state out from when it was last touched and turned, and tells of each change in it
export function createOwnState(onChange: () => void, now: () => number = Date.now, after?: After): OwnStateKeeper {
  let touchedAt: number | null = null
  let held = false
  let lastTurn: { at: number; dial: Dial } | null = null
  const nextChange = createDelay(after)

  const since = (at: number | null): number => (at === null ? Infinity : now() - at)
  const current = (): OwnState => ({
    touched: held || since(touchedAt) < lingerMs,
    turning: since(lastTurn?.at ?? null) < lingerMs,
    quiet: !held && since(touchedAt) >= quietAfterMs,
  })
  const turned = (): Dial | null => (lastTurn && since(lastTurn.at) < lingerMs ? lastTurn.dial : null)

  // The times at which the state changes by itself
  const changes = (): number[] => [
    ...(held || touchedAt === null ? [] : [touchedAt + lingerMs, touchedAt + quietAfterMs]),
    ...(lastTurn ? [lastTurn.at + lingerMs] : []),
  ]

  let told = { ...current(), turned: turned() }

  const settle = (): void => {
    const ahead = changes().filter((at) => at > now())
    // Before the change is told, so that a failure there doesn't keep the state from changing again
    if (ahead.length > 0) nextChange.start((Math.min(...ahead) - now()) / 1000, settle)
    else nextChange.cancel()

    const state = { ...current(), turned: turned() }
    const changed = Object.entries(state).some(([name, value]) => told[name as keyof typeof state] !== value)
    told = state
    if (changed) onChange()
  }

  return {
    current,
    turned,
    touch: (isHeld) => {
      touchedAt = now()
      held = isHeld
      settle()
    },
    turn: (dial) => {
      lastTurn = { at: now(), dial }
      settle()
    },
    forget: () => {
      touchedAt = null
      held = false
      lastTurn = null
      settle()
    },
    refresh: settle,
  }
}
