import { type After, createDelay } from "../delay"
import { createForwardClock } from "../forwardclock"
import type { Session } from "../sessions"
import type { Dial, OwnState } from "./decklayers"

type Calling = Pick<Session, "id" | "status">

export interface OwnStateKeeper {
  current: () => OwnState
  touch: (held: boolean) => void
  turn: (dial: Dial) => void
  forget: () => void
  // What the Mac says of its screens and its lock
  power: (change: Partial<Power>) => void
  // All the sessions that call for a blink, each time any of them may have changed
  attend: (calling: Calling[]) => void
  nudge: () => void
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
  // The sessions that call for a blink, each with when it came to its status
  calls: (Calling & { at: number })[]
  // What the blinks are counted from, so that all sessions blink together
  blinksFrom: number
  nudgedAt: number | null
}

const untouched = { touchedAt: null, held: false, lastTurn: null }

const touchMs = 30_000
const turnMs = 1000
const quietAfterMs = 10_000
const blinkMs = 400
const blinkingMs = 60_000
const nudgeMs = 5000

const blinksSince = (from: number, now: number): number => Math.floor((now - from) / blinkMs)

const blinkingAt = (now: number, { calls }: Past): string[] =>
  calls.filter(({ at }) => now - at < blinkingMs).map(({ id }) => id)

// Starts out of the blink. Every slow change falls on a fast one, so the two stay in step.
const inBlink = (blinks: number): boolean => blinks % 2 === 1

function stateAt(now: number, past: Past): OwnState {
  const { touchedAt, held, lastTurn, asleep, locked, blinksFrom, nudgedAt } = past
  const since = (at: number | null): number => (at === null ? Infinity : now - at)
  const blinking = blinkingAt(now, past)
  const blinks = blinking.length === 0 ? 0 : blinksSince(blinksFrom, now)

  return {
    touched: held || since(touchedAt) < touchMs,
    turning: lastTurn && since(lastTurn.at) < turnMs ? lastTurn.dial : null,
    quiet: !held && since(touchedAt) >= quietAfterMs,
    dark: asleep || locked,
    blinking,
    blink: inBlink(blinks),
    slowBlink: inBlink(Math.floor(blinks / 2)),
    nudged: since(nudgedAt) < nudgeMs,
  }
}

// The times at which the state changes by itself
function changesOf(past: Past, now: number): number[] {
  const { touchedAt, held, lastTurn, calls, blinksFrom, nudgedAt } = past
  return [
    ...(held || touchedAt === null ? [] : [touchedAt + touchMs, touchedAt + quietAfterMs]),
    ...(lastTurn ? [lastTurn.at + turnMs] : []),
    ...(blinkingAt(now, past).length === 0 ? [] : [blinksFrom + (blinksSince(blinksFrom, now) + 1) * blinkMs]),
    ...calls.map(({ at }) => at + blinkingMs),
    ...(nudgedAt === null ? [] : [nudgedAt + nudgeMs]),
  ]
}

const sameIds = (some: string[], others: string[]): boolean =>
  some.length === others.length && some.every((id, index) => id === others[index])

function sameState({ blinking, ...rest }: OwnState, { blinking: otherBlinking, ...others }: OwnState): boolean {
  const same = Object.entries(rest).every(([name, value]) => others[name as keyof typeof others] === value)
  return same && sameIds(blinking, otherBlinking)
}

// Works the deck's own state out from when it was last touched and turned, and tells of each change in it
export function createOwnState(onChange: () => void, clock?: () => number, after?: After): OwnStateKeeper {
  const now = createForwardClock(clock)
  let past: Past = { ...untouched, asleep: false, locked: false, calls: [], blinksFrom: 0, nudgedAt: null }
  let told = stateAt(now(), past)
  const nextChange = createDelay(after)

  // The state and its next change are for the same time: a change that fell between two would never be told
  const settle = (time = now()): void => {
    const ahead = changesOf(past, time).filter((at) => at > time)
    // Before the change is told, so that a failure there doesn't keep the state from changing again
    if (ahead.length > 0) nextChange.start((Math.min(...ahead) - time) / 1000, settle)
    else nextChange.cancel()

    const state = stateAt(time, past)
    const changed = !sameState(state, told)
    told = state
    if (changed) onChange()
  }

  const record = (changeAt: (time: number) => Partial<Past>): void => {
    const time = now()
    past = { ...past, ...changeAt(time) }
    settle(time)
  }

  return {
    current: () => stateAt(now(), past),
    touch: (held) => record((time) => ({ touchedAt: time, held })),
    turn: (dial) => record((time) => ({ lastTurn: { at: time, dial } })),
    forget: () => record(() => untouched),
    power: (change) => record(() => change),
    attend: (calling) =>
      record((time) => ({
        calls: calling.map(({ id, status }) => {
          const known = past.calls.find((call) => call.id === id && call.status === status)
          return known ?? { id, status, at: time }
        }),
        blinksFrom: blinkingAt(time, past).length > 0 ? past.blinksFrom : time,
      })),
    nudge: () => record((time) => ({ nudgedAt: time })),
    refresh: () => settle(),
  }
}
