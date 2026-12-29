import type { App } from "../app"
import type { Level } from "./level"
import type { Mode } from "../mode"
import { reportError } from "../report"

// What the deck works out about itself
export interface OwnState {
  // While a control is held, and until a second after the last touch
  touched: boolean
  // Until a second after a dial with a level was last turned
  turning: boolean
}

// What a layer's condition can ask about
export interface DeckState {
  // The app in front, when it is one of the listed apps
  app: App | null
  mode: Mode | null
}

export interface Button {
  label: string
  press?: () => void | Promise<unknown>
}

export interface Dial extends Button {
  // What turning the dial changes, and what the strip shows above it
  level?: Level
}

// What a slot is assigned, whichever kind it is: a button's control has no level
export type Control = Dial

export const buttonNumbers = [1, 2, 3, 4, 5, 6, 7, 8] as const
export const dialNumbers = [1, 2, 3, 4] as const
export type ButtonNumber = (typeof buttonNumbers)[number]
export type DialNumber = (typeof dialNumbers)[number]

export interface Layer {
  name: string
  // Always, when left out
  when?: (state: DeckState) => boolean
  buttons?: Partial<Record<ButtonNumber, Button>>
  dials?: Partial<Record<DialNumber, Dial>>
}

// A place on the deck that a layer can list a control for
export type Slot = { kind: "button"; number: ButtonNumber } | { kind: "dial"; number: DialNumber }

export const slotName = ({ kind, number }: Slot): string => `${kind} ${number}`

export interface Binding {
  layer: string
  control: Control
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

function controlIn({ buttons, dials }: Layer, slot: Slot): Control | undefined {
  return slot.kind === "button" ? buttons?.[slot.number] : dials?.[slot.number]
}

// The layers are listed from the highest down
export function bindingFor(active: Layer[], slot: Slot): Binding | null {
  for (const layer of active) {
    const control = controlIn(layer, slot)
    if (control) return { layer: layer.name, control }
  }
  return null
}

async function runPress(name: string, { label, press }: Control, reportFailure: Report): Promise<void> {
  try {
    await press?.()
  } catch (error) {
    reportFailure(`The deck's ${name} (${label}) failed: ${error}`)
  }
}

export interface GestureHandler {
  handle: (slot: Slot, gesture: Gesture) => Binding | null
  // Whether any control is held, listed by a layer or not
  anyHeld: () => boolean
}

// A control that is held keeps the binding it was pressed with, so a change of layers can't give its release to another
export function createGestureHandler(
  find: (slot: Slot) => Binding | null,
  log: Report,
  reportFailure: Report = reportError,
): GestureHandler {
  const held = new Map<string, Binding | null>()

  const handle = (slot: Slot, gesture: Gesture): Binding | null => {
    const name = slotName(slot)
    const binding = held.has(name) && gesture !== "pressed" ? (held.get(name) ?? null) : find(slot)
    if (gesture === "pressed") held.set(name, binding)
    if (gesture === "released") held.delete(name)

    log(`${name} ${gesture}: ${binding ? `${binding.control.label}, from ${binding.layer}` : "no layer lists it"}`)
    if (!binding) return null

    if (gesture === "pressed") void runPress(name, binding.control, reportFailure)
    if (gesture === "turned left") binding.control.level?.change(-step)
    if (gesture === "turned right") binding.control.level?.change(step)
    return binding
  }

  return { handle, anyHeld: () => held.size > 0 }
}

export function dialGesture(isDown: boolean, turningLeft: boolean, turningRight: boolean): Gesture {
  if (turningLeft) return "turned left"
  if (turningRight) return "turned right"
  return isDown ? "pressed" : "released"
}
