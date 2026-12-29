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
  // Whether any session needs attention
  attend: (needed: boolean) => void
  nudge: () => void
  openMenu: (name: string) => void
  closeMenu: () => void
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
  // The menu that was opened, which may have closed by itself since
  menu: string | null
  // Since when a session has needed attention
  attentionAt: number | null
  nudgedAt: number | null
}

const untouched = { touchedAt: null, held: false, lastTurn: null, menu: null }

const touchMs = 30_000
const turnMs = 1000
const quietAfterMs = 2 * 60 * 1000
const blinkMs = 400
const nudgeMs = 5000
const menuMs = 60_000

const blinksSince = (attentionAt: number, now: number): number => Math.floor((now - attentionAt) / blinkMs)

// Starts out of the blink. Every slow change falls on a fast one, so the two stay in step.
const inBlink = (blinks: number): boolean => blinks % 2 === 1

function stateAt(
  now: number,
  { touchedAt, held, lastTurn, menu, asleep, locked, attentionAt, nudgedAt }: Past,
): OwnState & { turned: Dial | null } {
  const since = (at: number | null): number => (at === null ? Infinity : now - at)
  const turning = since(lastTurn?.at ?? null) < turnMs
  const blinks = attentionAt === null ? 0 : blinksSince(attentionAt, now)

  return {
    touched: held || since(touchedAt) < touchMs,
    turning,
    turned: turning && lastTurn ? lastTurn.dial : null,
    quiet: !held && since(touchedAt) >= quietAfterMs,
    dark: asleep || locked,
    blink: inBlink(blinks),
    slowBlink: inBlink(Math.floor(blinks / 2)),
    nudged: since(nudgedAt) < nudgeMs,
    menu: held || since(touchedAt) < menuMs ? menu : null,
  }
}

// The times at which the state changes by itself
function changesOf({ touchedAt, held, lastTurn, attentionAt, nudgedAt }: Past, now: number): number[] {
  return [
    ...(held || touchedAt === null ? [] : [touchedAt + touchMs, touchedAt + menuMs, touchedAt + quietAfterMs]),
    ...(lastTurn ? [lastTurn.at + turnMs] : []),
    ...(attentionAt === null ? [] : [attentionAt + (blinksSince(attentionAt, now) + 1) * blinkMs]),
    ...(nudgedAt === null ? [] : [nudgedAt + nudgeMs]),
  ]
}

// Works the deck's own state out from when it was last touched and turned, and tells of each change in it
export function createOwnState(onChange: () => void, now: () => number = Date.now, after?: After): OwnStateKeeper {
  let past: Past = { ...untouched, asleep: false, locked: false, attentionAt: null, nudgedAt: null }
  let told = stateAt(now(), past)
  const nextChange = createDelay(after)

  // The state and its next change are for the same time: a change that fell between two would never be told
  const settle = (time = now()): void => {
    const ahead = changesOf(past, time).filter((at) => at > time)
    // Before the change is told, so that a failure there doesn't keep the state from changing again
    if (ahead.length > 0) nextChange.start((Math.min(...ahead) - time) / 1000, settle)
    else nextChange.cancel()

    const state = stateAt(time, past)
    const changed = Object.entries(state).some(([name, value]) => told[name as keyof typeof state] !== value)
    told = state
    if (changed) onChange()
  }

  const record = (changeAt: (time: number) => Partial<Past>): void => {
    const time = now()
    past = { ...past, ...changeAt(time) }
    settle(time)
  }

  return {
    current: () => {
      const { turned: _, ...state } = stateAt(now(), past)
      return state
    },
    turned: () => stateAt(now(), past).turned,
    // A menu that has closed by itself stays closed
    touch: (held) => record((time) => ({ touchedAt: time, held, menu: stateAt(time, past).menu })),
    turn: (dial) => record((time) => ({ lastTurn: { at: time, dial } })),
    forget: () => record(() => untouched),
    power: (change) => record(() => change),
    attend: (needed) => record((time) => ({ attentionAt: needed ? (past.attentionAt ?? time) : null })),
    nudge: () => record((time) => ({ nudgedAt: time })),
    openMenu: (name) => record(() => ({ menu: name })),
    closeMenu: () => record(() => ({ menu: null })),
    refresh: () => settle(),
  }
}
