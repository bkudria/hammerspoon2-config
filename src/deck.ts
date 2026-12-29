import { type App, appForBundleID } from "./apps"
import { backlight, button, keyElements, segment, stripElements, touchedDial } from "./deckface"
import type { Style } from "./gruvbox"
import type { Level } from "./level"
import { brightness, contrast } from "./lunar"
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
const keyNumbers: KeyNumber[] = [1, 2, 3, 4, 5, 6, 7, 8]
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

interface Linger<T> {
  current: () => T | null
  // Until a second from now, or until it is shown again if it is kept
  show: (value: T, keep?: boolean) => void
  clear: () => void
}

const lingerSeconds = 1

export function createLinger<T>(
  after: (seconds: number, end: () => void) => { stop: () => void },
  onEnd: () => void,
): Linger<T> {
  let current: T | null = null
  let timer: { stop: () => void } | null = null

  const clear = (): void => {
    timer?.stop()
    timer = null
    current = null
  }

  return {
    current: () => current,
    show: (value, keep = false) => {
      clear()
      current = value
      if (keep) return
      timer = after(lingerSeconds, () => {
        clear()
        onEnd()
      })
    },
    clear,
  }
}

export function dialGesture(isDown: boolean, turningLeft: boolean, turningRight: boolean): Gesture {
  if (turningLeft) return "turned left"
  if (turningRight) return "turned right"
  return isDown ? "pressed" : "released"
}

const fullBacklight = 100

const log = (message: string): void => console.info(`Deck: ${message}`)

// Gives a Stream Deck Plus the layers' controls, whenever one is connected
export function startDeck(layers: Layer[]): void {
  let device: HSStreamDeckDevice | null = null
  let state: DeckState = { app: appForBundleID(hs.application.frontmost()?.bundleID ?? null), mode: savedMode() }
  let active = activeLayers(layers, state)
  let style: Style = hs.hostinfo.interfaceStyle()
  // What the deck shows now, so that only a change is sent
  let shownBacklight: number | null = null
  const shown = new Map<Slot, string>()

  const canvases = {
    key: hs.canvas.create({ x: 0, y: 0, ...button }),
    dial: hs.canvas.create({ x: 0, y: 0, ...segment }),
  }
  const find = (slot: Slot): Answer | null => answerFor(active, slot)
  const controlOf = (slot: Slot): Dial | null => find(slot)?.control ?? null
  const logLayers = (): void => log(`layers ${active.map(({ name }) => name).join(", ") || "none"}`)

  const draw = (slot: Slot, canvas: HSCanvas, elements: HSCanvasElement[], send: (image: HSImage) => void): void => {
    const drawn = JSON.stringify(elements)
    if (shown.get(slot) === drawn) return
    const image = canvas.replaceElements(elements).imageFromCanvas()
    if (!image) throw new Error(`Could not draw the deck's ${slot}`)
    send(image)
    shown.set(slot, drawn)
  }

  const showNow = (): void => {
    const to = device
    if (!to) return

    const light = touched.current() ? fullBacklight : backlight(brightness.reading(), contrast.reading())
    if (light !== shownBacklight) to.setBrightness(light)
    shownBacklight = light

    const strip = stripElements(
      dialNumbers.map((number) => controlOf(`dial ${number}`)),
      turned.current(),
      style,
    )
    strip.forEach((elements, index) => {
      const number = dialNumbers[index] as DialNumber
      draw(`dial ${number}`, canvases.dial, elements, (image) => to.setScreenImage(number, image))
    })
    for (const number of keyNumbers) {
      const elements = keyElements(controlOf(`key ${number}`), style)
      draw(`key ${number}`, canvases.key, elements, (image) => to.setButtonImage(number, image))
    }
  }

  // Once for everything that changes together
  let showing = false
  const show = (): void => {
    if (showing) return
    showing = true
    void Promise.resolve().then(() => {
      showing = false
      try {
        showNow()
      } catch (error) {
        reportError(`Could not show the deck: ${error}`)
      }
    })
  }

  const after = (seconds: number, end: () => void): HSTimer => hs.timer.doAfter(seconds, end)
  const touched = createLinger<true>(after, show)
  const turned = createLinger<Dial>(after, show)

  const showAfresh = (): void => {
    shownBacklight = null
    shown.clear()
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

    const act = createControls(find, log)
    const held = new Set<Slot>()
    const handle = (slot: Slot, gesture: Gesture): void => {
      if (gesture === "pressed") held.add(slot)
      if (gesture === "released") held.delete(slot)
      touched.show(true, held.size > 0)

      const control = act(slot, gesture)?.control
      if (control?.level && gesture.startsWith("turned")) turned.show(control)
      show()
    }

    connected
      .onButton((_, key, isDown) => handle(`key ${key as KeyNumber}`, isDown ? "pressed" : "released"))
      .onEncoder((_, dial, isDown, left, right) =>
        handle(`dial ${dial as DialNumber}`, dialGesture(isDown, left, right)),
      )
      .onScreen((_, touch, x) => {
        log(`strip ${touch} above dial ${touchedDial(x)}`)
        touched.show(true, held.size > 0)
        show()
      })
    showAfresh()
  }

  hs.streamdeck.on("connected", connect)
  hs.streamdeck.on("disconnected", (gone) => {
    if (device?.serialNumber !== gone.serialNumber) return
    device = null
    touched.clear()
    turned.clear()
    log("disconnected")
  })

  hs.application.on("didActivate", (app) => update({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => update({ mode }))
  hs.hostinfo.on("interfaceStyle", () => {
    style = hs.hostinfo.interfaceStyle()
    show()
  })
  hs.power.on("systemDidWake", showAfresh)

  const dials = layers.flatMap((layer) => Object.values(layer.dials ?? {}))
  const levels = dials.flatMap(({ level }) => (level ? [level] : []))
  for (const level of new Set([brightness, contrast, ...levels])) level.watch(show)

  const attached = hs.streamdeck.all()
  attached.forEach(connect)
  if (!device) log("waiting for a Stream Deck Plus")
}
