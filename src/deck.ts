import { type App, appForBundleID } from "./apps"
import type { Level, Reading } from "./level"
import { brightness } from "./lunar"
import { type Mode, onModeChange, savedMode } from "./mode"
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

type KeyNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type DialNumber = 1 | 2 | 3 | 4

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

type Gesture = "pressed" | "released" | "turned left" | "turned right"

type Report = (message: string) => void

const step = 5
const dialNumbers: DialNumber[] = [1, 2, 3, 4]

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
): (slot: Slot, gesture: Gesture) => void {
  const held = new Map<Slot, Answer | null>()

  return (slot, gesture) => {
    const answer = held.has(slot) && gesture !== "pressed" ? (held.get(slot) ?? null) : find(slot)
    if (gesture === "pressed") held.set(slot, answer)
    if (gesture === "released") held.delete(slot)

    log(`${slot} ${gesture}: ${answer ? `${answer.control.label}, from ${answer.layer}` : "no layer lists it"}`)
    if (!answer) return

    if (gesture === "pressed") void runPress(slot, answer.control, reportFailure)
    if (gesture === "turned left") answer.control.level?.change(-step)
    if (gesture === "turned right") answer.control.level?.change(step)
  }
}

export function dialGesture(isDown: boolean, turningLeft: boolean, turningRight: boolean): Gesture {
  if (turningLeft) return "turned left"
  if (turningRight) return "turned right"
  return isDown ? "pressed" : "released"
}

export interface DialView {
  label: string
  text: string
  // From 0 to 1, or null for a dial with nothing to measure
  filled: number | null
  muted: boolean
}

export function dialView(dial: Dial | null): DialView | null {
  if (!dial) return null
  const { label, level } = dial
  if (!level) return { label, text: "", filled: null, muted: false }

  const reading = level.reading()
  if (!reading) return { label, text: "–", filled: 0, muted: false }
  const muted = reading.muted ?? false
  return { label, text: muted ? "Muted" : `${Math.round(reading.value)}`, filled: reading.value / 100, muted }
}

const brightest = 50
const dimmest = 10

export function backlight(screens: Reading | null): number {
  if (!screens) return brightest
  return Math.min(brightest, Math.max(dimmest, Math.floor(screens.value / 2)))
}

const segment = { w: 200, h: 100 }

export function touchedDial(x: number): number {
  return Math.min(dialNumbers.length, Math.floor(x / segment.w) + 1)
}

const margin = 16
const barHeight = 8
const colors = { background: "#000000", label: "#a89984", text: "#ebdbb2", track: "#3c3836", bar: "#d65d0e", muted: "#665c54" }

function dialElements(view: DialView | null): HSCanvasElement[] {
  const background: HSCanvasElement = { type: "rectangle", action: "fill", fillColor: { hex: colors.background } }
  if (!view) return [background]

  const width = segment.w - 2 * margin
  const bar = (w: number, hex: string): HSCanvasElement => ({
    type: "rectangle",
    action: "fill",
    fillColor: { hex },
    frame: { x: margin, y: segment.h - margin - barHeight, w, h: barHeight },
  })
  return [
    background,
    {
      type: "text",
      text: view.label,
      textSize: 18,
      textColor: { hex: colors.label },
      frame: { x: margin, y: 8, w: width, h: 24 },
    },
    {
      type: "text",
      text: view.text,
      textSize: 32,
      textColor: { hex: view.muted ? colors.muted : colors.text },
      frame: { x: margin, y: 30, w: width, h: 42 },
    },
    ...(view.filled === null
      ? []
      : [bar(width, colors.track), bar(width * view.filled, view.muted ? colors.muted : colors.bar)]),
  ]
}

const log = (message: string): void => console.info(`Deck: ${message}`)

// Gives a Stream Deck Plus the layers' controls, whenever one is connected
export function startDeck(layers: Layer[]): void {
  let device: HSStreamDeckDevice | null = null
  let state: DeckState = { app: appForBundleID(hs.application.frontmost()?.bundleID ?? null), mode: savedMode() }
  let active = activeLayers(layers, state)
  // What the deck shows now, so that only a change is sent
  let shownBacklight: number | null = null
  const shownDials = new Map<DialNumber, string>()

  const canvas = hs.canvas.create({ x: 0, y: 0, ...segment })
  const find = (slot: Slot): Answer | null => answerFor(active, slot)
  const logLayers = (): void => log(`layers ${active.map(({ name }) => name).join(", ") || "none"}`)

  const show = (): void => {
    if (!device) return

    const light = backlight(brightness.reading())
    if (light !== shownBacklight) device.setBrightness(light)
    shownBacklight = light

    for (const number of dialNumbers) {
      const view = dialView(find(`dial ${number}`)?.control ?? null)
      const drawn = JSON.stringify(view)
      if (shownDials.get(number) === drawn) continue
      const image = canvas.replaceElements(dialElements(view)).imageFromCanvas()
      if (!image) throw new Error(`Could not draw the strip above dial ${number}`)
      device.setScreenImage(number, image)
      shownDials.set(number, drawn)
    }
  }

  const showAfresh = (): void => {
    shownBacklight = null
    shownDials.clear()
    show()
  }

  const update = (change: Partial<DeckState>): void => {
    state = { ...state, ...change }
    const before = active
    active = activeLayers(layers, state)
    if (active.length === before.length && active.every((layer, index) => layer === before[index])) return
    logLayers()
    show()
  }

  const connect = (connected: HSStreamDeckDevice): void => {
    if (device?.serialNumber === connected.serialNumber) return
    if (connected.encoderCount !== dialNumbers.length) {
      log(`left alone ${connected.deckType}, which is not a Stream Deck Plus`)
      return
    }
    device = connected
    log(`connected to ${connected.deckType}`)
    logLayers()

    const handle = createControls(find, log)
    const black = HSColor.named("black")
    for (let key = 1; key <= connected.keyCount; key++) connected.setButtonColor(key, black)
    connected
      .onButton((_, key, isDown) => handle(`key ${key as KeyNumber}`, isDown ? "pressed" : "released"))
      .onEncoder((_, dial, isDown, left, right) => handle(`dial ${dial as DialNumber}`, dialGesture(isDown, left, right)))
      .onScreen((_, touch, x) => log(`strip ${touch} above dial ${touchedDial(x)}`))
    showAfresh()
  }

  hs.streamdeck.on("connected", connect)
  hs.streamdeck.on("disconnected", (gone) => {
    if (device?.serialNumber !== gone.serialNumber) return
    device = null
    log("disconnected")
  })

  hs.application.on("didActivate", (app) => update({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => update({ mode }))
  hs.power.on("systemDidWake", showAfresh)

  const dials = layers.flatMap((layer) => Object.values(layer.dials ?? {}))
  const levels = dials.flatMap(({ level }) => (level ? [level] : []))
  for (const level of new Set([brightness, ...levels])) level.watch(show)

  const attached = hs.streamdeck.all()
  attached.forEach(connect)
  if (!device) log("waiting for a Stream Deck Plus")
}
