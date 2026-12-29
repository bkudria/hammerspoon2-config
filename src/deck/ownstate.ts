import { type After, createDelay } from "../delay"
import type { Dial, OwnState } from "./decklayers"

export interface OwnStateKeeper {
  current: () => OwnState
  // The dial that is turning
  turned: () => Dial | null
  touch: (held: boolean) => void
  turn: (dial: Dial) => void
  forget: () => void
}

const lingerMs = 1000

// Works the deck's own state out from when it was last touched and turned, and tells of each change in it
export function createOwnState(onChange: () => void, now: () => number = Date.now, after?: After): OwnStateKeeper {
  let touchedAt: number | null = null
  let held = false
  let lastTurn: { at: number; dial: Dial } | null = null
  const nextEnd = createDelay(after)

  const lingers = (at: number | null): at is number => at !== null && now() - at < lingerMs
  const current = (): OwnState => ({
    touched: held || lingers(touchedAt),
    turning: lingers(lastTurn?.at ?? null),
  })
  const turned = (): Dial | null => (lastTurn && lingers(lastTurn.at) ? lastTurn.dial : null)

  let told = { ...current(), turned: turned() }

  const settle = (): void => {
    const ends = [held ? null : touchedAt, lastTurn?.at ?? null].filter(lingers).map((at) => at + lingerMs)
    // Before the change is told, so that a failure there doesn't keep the state from ending
    if (ends.length > 0) nextEnd.start((Math.min(...ends) - now()) / 1000, settle)
    else nextEnd.cancel()

    const state = { ...current(), turned: turned() }
    const changed = state.touched !== told.touched || state.turning !== told.turning || state.turned !== told.turned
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
  }
}
