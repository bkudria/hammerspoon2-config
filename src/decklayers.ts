import type { App } from "./app"
import type { Level } from "./level"
import type { Mode } from "./mode"
import { reportError } from "./report"

// What a layer's condition can ask about
export interface DeckState {
  // The app in front, when it is one of the listed apps
  app: App | null
  mode: Mode | null
}

export interface Key {
  label: string
  press?: () => void | Promise<unknown>
}

export interface Dial extends Key {
  // What turning the dial changes, and what the strip shows above it
  level?: Level
}

export const keyNumbers = [1, 2, 3, 4, 5, 6, 7, 8] as const
export const dialNumbers = [1, 2, 3, 4] as const
export type KeyNumber = (typeof keyNumbers)[number]
export type DialNumber = (typeof dialNumbers)[number]

export interface Layer {
  name: string
  // Always, when left out
  when?: (state: DeckState) => boolean
  keys?: Partial<Record<KeyNumber, Key>>
  dials?: Partial<Record<DialNumber, Dial>>
}

export type Slot = `key ${KeyNumber}` | `dial ${DialNumber}`

export interface Answer {
  layer: string
  control: Dial
}

export type Gesture = "pressed" | "released" | "turned left" | "turned right"

type Report = (message: string) => void

const step = 5

export function activeLayers(layers: Layer[], state: DeckState, reportFailure: Report = reportError): Layer[] {
  return layers.filter(({ name, when }) => {
    try {
      return when?.(state) ?? true
    } catch (error) {
      reportFailure(`The condition of the deck's ${name} layer failed: ${error}`)
      return false
    }
  })
}

interface Layers {
  // From the highest down
  active: () => Layer[]
  // Answers whether other layers are active now
  update: (change: Partial<DeckState>) => boolean
}

export function createLayers(layers: Layer[], start: DeckState): Layers {
  let state = start
  let active = activeLayers(layers, state)

  return {
    active: () => active,
    update: (change) => {
      state = { ...state, ...change }
      const before = active
      active = activeLayers(layers, state)
      return active.length !== before.length || active.some((layer, index) => layer !== before[index])
    },
  }
}

// The layers are listed from the highest down
export function answerFor(active: Layer[], slot: Slot): Answer | null {
  const [kind, number] = slot.split(" ") as ["key" | "dial", string]
  for (const { name, keys, dials } of active) {
    const listed: Record<string, Dial> = (kind === "key" ? keys : dials) ?? {}
    const control = listed[number]
    if (control) return { layer: name, control }
  }
  return null
}

async function runPress(slot: Slot, { label, press }: Key, reportFailure: Report): Promise<void> {
  try {
    await press?.()
  } catch (error) {
    reportFailure(`The deck's ${slot} (${label}) failed: ${error}`)
  }
}

// A control that is held keeps the answer it was pressed with, so a change of layers can't give its release to another
export function createControls(
  find: (slot: Slot) => Answer | null,
  log: Report,
  reportFailure: Report = reportError,
): (slot: Slot, gesture: Gesture) => Answer | null {
  const held = new Map<Slot, Answer | null>()

  return (slot, gesture) => {
    const answer = held.has(slot) && gesture !== "pressed" ? (held.get(slot) ?? null) : find(slot)
    if (gesture === "pressed") held.set(slot, answer)
    if (gesture === "released") held.delete(slot)

    log(`${slot} ${gesture}: ${answer ? `${answer.control.label}, from ${answer.layer}` : "no layer lists it"}`)
    if (!answer) return null

    if (gesture === "pressed") void runPress(slot, answer.control, reportFailure)
    if (gesture === "turned left") answer.control.level?.change(-step)
    if (gesture === "turned right") answer.control.level?.change(step)
    return answer
  }
}

export function dialGesture(isDown: boolean, turningLeft: boolean, turningRight: boolean): Gesture {
  if (turningLeft) return "turned left"
  if (turningRight) return "turned right"
  return isDown ? "pressed" : "released"
}
