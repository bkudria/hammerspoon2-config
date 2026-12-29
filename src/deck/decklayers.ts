import type { App } from "../app"
import type { Style } from "./gruvbox"
import type { IconName } from "./icons"
import type { Level } from "./level"
import type { Mode } from "../mode"
import { reportError } from "../report"
import type { Session } from "../sessions"

// What the deck works out about itself
export interface OwnState {
  // While a control is held, and until 30 seconds after the last touch
  touched: boolean
  // Until a second after a dial with a level was last turned
  turning: boolean
  // From two minutes after the last touch, and before the first
  quiet: boolean
  // While the screens are asleep or the Mac is locked
  dark: boolean
  // In and out, every 0.4 seconds, while a session needs attention
  blink: boolean
  // The same, at half the pace
  slowBlink: boolean
  // For five seconds after a session starts to need attention
  nudged: boolean
  // The menu that a button opened, until it is closed or a minute has passed without a touch
  menu: string | null
}

// What the deck follows outside itself
export interface Surroundings {
  // The app in front, when it is one of the listed apps
  app: App | null
  mode: Mode | null
  // Null while they can't be read
  sessions: Session[] | null
}

// What a layer's condition can ask about
export type DeckState = OwnState & Surroundings

// What a button and a dial have in common
interface Pressable {
  label: string
  press?: () => void | Promise<unknown>
}

export interface Button extends Pressable {
  tile?: Tile
  // The menu that a press opens, which a layer can then ask about
  opens?: string
  // Whether what it stands for is no longer there, so that it answers to nothing
  gone?: (state: DeckState) => boolean
}

export interface Dial extends Pressable {
  // Stands in for the label above the dial, and beside it while the dial is turning
  icon?: IconName
  // What turning the dial changes, and what the strip shows above it
  level?: Level
}

// What a slot is assigned, read as either kind: a button's control has no level, and a dial's no tile and no menu
export type Control = Button & Dial

export const buttonNumbers = [1, 2, 3, 4, 5, 6, 7, 8] as const
export const dialNumbers = [1, 2, 3, 4] as const
export type ButtonNumber = (typeof buttonNumbers)[number]
export type DialNumber = (typeof dialNumbers)[number]

// What a picture is drawn from
export interface Showing {
  style: Style
  // The dial that is turning
  turned: Dial | null
  time: Date
  deck: DeckState
}

// Gives the picture of the whole strip, 800 by 100, with each element placed by a frame
export type Strip = (showing: Showing) => HSCanvasElement[]

// Gives the picture of a button, 120 by 120, in place of its label
export type Tile = (showing: Showing) => HSCanvasElement[]

export type LayerButtons = Partial<Record<ButtonNumber, Button>>

export interface Layer {
  name: string
  // Always, when left out
  when?: (state: DeckState) => boolean
  // Given as a function, they are worked out from the state when the layer becomes active, and hold while it is
  buttons?: LayerButtons | ((state: DeckState) => LayerButtons)
  dials?: Partial<Record<DialNumber, Dial>>
  // From 0 to 100
  backlight?: number | (() => number)
  // In place of a meter above each dial
  strip?: Strip
  // The kinds of control that it keeps from the layers below, but for those it lists itself
  covers?: ("buttons" | "dials")[]
}

// A layer whose buttons have been worked out
export type ActiveLayer = Omit<Layer, "buttons"> & { buttons?: LayerButtons }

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
  active: () => ActiveLayer[]
  // Answers whether other layers are active now
  update: (change: Partial<DeckState>) => boolean
  state: () => DeckState
}

export function createLayers(layers: Layer[], start: DeckState, reportFailure: Report = reportError): Layers {
  let state = start
  const workedOut = new Map<Layer, ActiveLayer>()

  const workOut = ({ buttons, ...layer }: Layer): ActiveLayer => {
    if (typeof buttons !== "function") return { ...layer, buttons }
    try {
      return { ...layer, buttons: buttons(state) }
    } catch (error) {
      reportFailure(`The buttons of the deck's ${layer.name} layer failed: ${error}`)
      return layer
    }
  }

  const settle = (): ActiveLayer[] => {
    const active = activeLayers(layers, state, reportFailure)
    for (const layer of workedOut.keys()) if (!active.includes(layer)) workedOut.delete(layer)
    for (const layer of active) if (!workedOut.has(layer)) workedOut.set(layer, workOut(layer))
    return active.flatMap((layer) => workedOut.get(layer) ?? [])
  }

  let active = settle()

  return {
    active: () => active,
    update: (change) => {
      state = { ...state, ...change }
      const before = active
      active = settle()
      return active.length !== before.length || active.some((layer, index) => layer !== before[index])
    },
    state: () => state,
  }
}

const fullBacklight = 100

// The layers are listed from the highest down
export function backlightOf(active: ActiveLayer[]): number {
  const given = active.find((layer) => layer.backlight !== undefined)?.backlight ?? fullBacklight
  return typeof given === "function" ? given() : given
}

export function stripOf(active: ActiveLayer[]): Strip | null {
  return active.find(({ strip }) => strip)?.strip ?? null
}

function controlIn({ buttons, dials }: ActiveLayer, slot: Slot): Control | undefined {
  return slot.kind === "button" ? buttons?.[slot.number] : dials?.[slot.number]
}

// The layers are listed from the highest down
export function bindingFor(active: ActiveLayer[], slot: Slot, state: DeckState): Binding | null {
  for (const layer of active) {
    const control = controlIn(layer, slot)
    if (control) return control.gone?.(state) ? null : { layer: layer.name, control }
    if (layer.covers?.includes(`${slot.kind}s`)) return null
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

    log(
      `${name} ${gesture}: ${binding ? `${binding.control.label}, from ${binding.layer}` : "no layer answers for it"}`,
    )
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
