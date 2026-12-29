import { appForBundleID } from "../apps"
import { backlight, button, keyElements, segment, stripElements, touchedDial } from "./deckface"
import {
  type Binding,
  bindingFor,
  type Control,
  createGestureHandler,
  createLayers,
  type DeckState,
  type Dial,
  dialGesture,
  type DialNumber,
  dialNumbers,
  type Gesture,
  type GestureHandler,
  type KeyNumber,
  keyNumbers,
  type Layer,
  type Slot,
  slotName,
} from "./decklayers"
import type { Style } from "./gruvbox"
import type { Level } from "./level"
import { brightness, contrast } from "./lunar"
import { onModeChange, savedMode } from "../mode"
import { reportError } from "../report"

interface TemporaryValue<T> {
  current: () => T | null
  // Until a second from now, or until it is shown again if it is kept
  show: (value: T, keep?: boolean) => void
  clear: () => void
}

const shownSeconds = 1

export function createTemporaryValue<T>(
  after: (seconds: number, end: () => void) => { stop: () => void },
  onEnd: () => void,
): TemporaryValue<T> {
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
      timer = after(shownSeconds, () => {
        clear()
        onEnd()
      })
    },
    clear,
  }
}

interface DeckInteraction {
  gesture: (slot: Slot, gesture: Gesture) => void
  touchStrip: () => void
}

// Keeps up with the hands on the deck: whether they touch it, and the dial they turn
export function createDeckInteraction(
  handler: GestureHandler,
  touched: TemporaryValue<true>,
  turned: TemporaryValue<Dial>,
): DeckInteraction {
  const touch = (): void => touched.show(true, handler.anyHeld())

  return {
    gesture: (slot, gesture) => {
      const control = handler.handle(slot, gesture)?.control
      touch()
      if (control?.level && gesture.startsWith("turned")) turned.show(control)
    },
    touchStrip: touch,
  }
}

// Runs once for everything that asks for it together
export function soon(run: () => void, reportFailure: (error: unknown) => void): () => void {
  let waiting = false

  return () => {
    if (waiting) return
    waiting = true
    void Promise.resolve().then(() => {
      waiting = false
      try {
        run()
      } catch (error) {
        reportFailure(error)
      }
    })
  }
}

const fullBacklight = 100

interface Face {
  backlight: number
  strip: HSCanvasElement[][]
  keys: HSCanvasElement[][]
}

function faceOf(
  controlOf: (slot: Slot) => Control | null,
  isTouched: boolean,
  turned: Dial | null,
  style: Style,
): Face {
  return {
    backlight: isTouched ? fullBacklight : backlight(brightness.reading(), contrast.reading()),
    strip: stripElements(
      dialNumbers.map((number) => controlOf({ kind: "dial", number })),
      turned,
      style,
    ),
    keys: keyNumbers.map((number) => keyElements(controlOf({ kind: "key", number }), style)),
  }
}

interface Display {
  show: (device: HSStreamDeckDevice, face: Face) => void
  // Has the next face sent whole
  forget: () => void
}

// Sends a deck only what has changed since the last face it was sent
function createDisplay(): Display {
  let shownBacklight: number | null = null
  const shown = new Map<string, string>()
  const canvases = {
    key: hs.canvas.create({ x: 0, y: 0, ...button }),
    dial: hs.canvas.create({ x: 0, y: 0, ...segment }),
  }

  const draw = (slot: Slot, canvas: HSCanvas, elements: HSCanvasElement[], send: (image: HSImage) => void): void => {
    const name = slotName(slot)
    const drawn = JSON.stringify(elements)
    if (shown.get(name) === drawn) return
    const image = canvas.replaceElements(elements).imageFromCanvas()
    if (!image) throw new Error(`Could not draw the deck's ${name}`)
    send(image)
    shown.set(name, drawn)
  }

  return {
    show: (device, face) => {
      if (face.backlight !== shownBacklight) device.setBrightness(face.backlight)
      shownBacklight = face.backlight

      face.strip.forEach((elements, index) => {
        const number = dialNumbers[index] as DialNumber
        draw({ kind: "dial", number }, canvases.dial, elements, (image) => device.setScreenImage(number, image))
      })
      face.keys.forEach((elements, index) => {
        const number = keyNumbers[index] as KeyNumber
        draw({ kind: "key", number }, canvases.key, elements, (image) => device.setButtonImage(number, image))
      })
    },
    forget: () => {
      shownBacklight = null
      shown.clear()
    },
  }
}

const log = (message: string): void => console.info(`Deck: ${message}`)

function logLayers(active: Layer[]): void {
  log(`layers ${active.map(({ name }) => name).join(", ") || "none"}`)
}

function listenTo(device: HSStreamDeckDevice, { gesture, touchStrip }: DeckInteraction, onTouch: () => void): void {
  const handle = (slot: Slot, made: Gesture): void => {
    gesture(slot, made)
    onTouch()
  }

  device
    .onButton((_, key, isDown) => handle({ kind: "key", number: key as KeyNumber }, isDown ? "pressed" : "released"))
    .onEncoder((_, dial, isDown, left, right) =>
      handle({ kind: "dial", number: dial as DialNumber }, dialGesture(isDown, left, right)),
    )
    .onScreen((_, touch, x) => {
      log(`strip ${touch} above dial ${touchedDial(x)}`)
      touchStrip()
      onTouch()
    })
}

// The levels on the layers' dials, and those that the backlight follows
function levelsShown(layers: Layer[]): Set<Level> {
  const dials = layers.flatMap((layer) => Object.values(layer.dials ?? {}))
  return new Set([brightness, contrast, ...dials.flatMap(({ level }) => (level ? [level] : []))])
}

// Calls back as a Stream Deck Plus comes and goes, one at a time, and at once for one that is already there
function followDevice(onConnect: (device: HSStreamDeckDevice) => void, onDisconnect: () => void): void {
  let current: HSStreamDeckDevice | null = null

  const connect = (device: HSStreamDeckDevice): void => {
    if (current?.serialNumber === device.serialNumber) return
    if (device.encoderCount !== dialNumbers.length) {
      log(`left alone ${device.deckType}, which is not a Stream Deck Plus`)
      return
    }
    current = device
    log(`connected to ${device.deckType}`)
    onConnect(device)
  }

  hs.streamdeck.on("connected", connect)
  hs.streamdeck.on("disconnected", (gone) => {
    if (current?.serialNumber !== gone.serialNumber) return
    current = null
    onDisconnect()
    log("disconnected")
  })
  hs.streamdeck.all().forEach(connect)
  if (!current) log("waiting for a Stream Deck Plus")
}

// Gives a Stream Deck Plus the layers' controls, whenever one is connected
export function startDeck(listed: Layer[]): void {
  const frontApp = appForBundleID(hs.application.frontmost()?.bundleID ?? null)
  const layers = createLayers(listed, { app: frontApp, mode: savedMode() })
  const display = createDisplay()
  let device: HSStreamDeckDevice | null = null
  let style: Style = hs.hostinfo.interfaceStyle()

  const find = (slot: Slot): Binding | null => bindingFor(layers.active(), slot)
  const face = (): Face =>
    faceOf((slot) => find(slot)?.control ?? null, touched.current() !== null, turned.current(), style)
  const show = soon(
    () => device && display.show(device, face()),
    (error) => reportError(`Could not show the deck: ${error}`),
  )
  const showAfresh = (): void => {
    display.forget()
    show()
  }

  const after = (seconds: number, end: () => void): HSTimer => hs.timer.doAfter(seconds, end)
  const touched = createTemporaryValue<true>(after, show)
  const turned = createTemporaryValue<Dial>(after, show)

  const update = (change: Partial<DeckState>): void => {
    if (!layers.update(change)) return
    logLayers(layers.active())
    show()
  }
  hs.application.on("didActivate", (app) => update({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => update({ mode }))
  hs.hostinfo.on("interfaceStyle", () => {
    style = hs.hostinfo.interfaceStyle()
    show()
  })
  hs.power.on("systemDidWake", showAfresh)
  for (const level of levelsShown(listed)) level.watch(show)

  followDevice(
    (connected) => {
      device = connected
      logLayers(layers.active())
      listenTo(connected, createDeckInteraction(createGestureHandler(find, log), touched, turned), show)
      showAfresh()
    },
    () => {
      device = null
      touched.clear()
      turned.clear()
    },
  )
}
