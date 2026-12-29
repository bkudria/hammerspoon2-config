import type { App } from "../app"
import type { Level } from "./level"
import type { Mode } from "../mode"
import { reportError } from "../report"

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

// A place on the deck that a layer can list a control for
export type Slot = { kind: "key"; number: KeyNumber } | { kind: "dial"; number: DialNumber }

export const slotName = ({ kind, number }: Slot): string => `${kind} ${number}`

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

function controlIn({ keys, dials }: Layer, slot: Slot): Dial | undefined {
  return slot.kind === "key" ? keys?.[slot.number] : dials?.[slot.number]
}

// The layers are listed from the highest down
export function answerFor(active: Layer[], slot: Slot): Answer | null {
  for (const layer of active) {
    const control = controlIn(layer, slot)
    if (control) return { layer: layer.name, control }
  }
  return null
}

async function runPress(name: string, { label, press }: Key, reportFailure: Report): Promise<void> {
  try {
    await press?.()
  } catch (error) {
    reportFailure(`The deck's ${name} (${label}) failed: ${error}`)
  }
}

export interface Controls {
  handle: (slot: Slot, gesture: Gesture) => Answer | null
  // Whether any control is held, listed by a layer or not
  anyHeld: () => boolean
}

// A control that is held keeps the answer it was pressed with, so a change of layers can't give its release to another
export function createControls(
  find: (slot: Slot) => Answer | null,
  log: Report,
  reportFailure: Report = reportError,
): Controls {
  const held = new Map<string, Answer | null>()

  const handle = (slot: Slot, gesture: Gesture): Answer | null => {
    const name = slotName(slot)
    const answer = held.has(name) && gesture !== "pressed" ? (held.get(name) ?? null) : find(slot)
    if (gesture === "pressed") held.set(name, answer)
    if (gesture === "released") held.delete(name)

    log(`${name} ${gesture}: ${answer ? `${answer.control.label}, from ${answer.layer}` : "no layer lists it"}`)
    if (!answer) return null

    if (gesture === "pressed") void runPress(name, answer.control, reportFailure)
    if (gesture === "turned left") answer.control.level?.change(-step)
    if (gesture === "turned right") answer.control.level?.change(step)
    return answer
  }

  return { handle, anyHeld: () => held.size > 0 }
}

export function dialGesture(isDown: boolean, turningLeft: boolean, turningRight: boolean): Gesture {
  if (turningLeft) return "turned left"
  if (turningRight) return "turned right"
  return isDown ? "pressed" : "released"
}
