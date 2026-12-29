import { everyMinute } from "../clock"
import { backlight, buttonSize, type Drawing, drawings, quietBacklight, segment, touchedDial } from "./deckface"
import {
  backlightOf,
  type Binding,
  bindingFor,
  type Button,
  type ButtonNumber,
  createGestureHandler,
  createLayers,
  type DeckState,
  dialGesture,
  type DialNumber,
  dialNumbers,
  type Gesture,
  type GestureHandler,
  type Layer,
  type Slot,
  slotName,
} from "./decklayers"
import type { Style } from "./gruvbox"
import type { Level } from "./level"
import { brightness, contrast } from "./lunar"
import { createOwnState, type OwnStateKeeper } from "./ownstate"
import { reportError } from "../report"
import { followSurroundings, surroundings } from "./surroundings"

interface DeckInteraction {
  gesture: (slot: Slot, gesture: Gesture) => void
  touchStrip: () => void
}

// Keeps up with the hands on the deck: whether they touch it, and the dial they turn
export function createDeckInteraction(handler: GestureHandler, state: OwnStateKeeper): DeckInteraction {
  const touch = (): void => state.touch(handler.anyHeld())

  // A button that answers to nothing closes an open menu
  const pressButton = (button: Button | undefined): void => {
    if (!button) state.closeMenu()
    else if (button.opens) state.openMenu(button.opens)
  }

  return {
    gesture: (slot, gesture) => {
      // A late timer can have left a menu open past its minute
      state.refresh()
      const control = handler.handle(slot, gesture)?.control
      touch()
      if (control?.level && gesture.startsWith("turned")) state.turn(control)
      if (slot.kind === "button" && gesture === "pressed") pressButton(control)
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

// The backlight that goes with the screens
export const followScreens = (): number => backlight(brightness.reading(), contrast.reading())

// The same for a quiet deck, a little lower
export const justBelowScreens = (): number => quietBacklight(brightness.reading(), contrast.reading())

interface Face {
  backlight: number
  drawings: Drawing[]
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
    button: hs.canvas.create({ x: 0, y: 0, ...buttonSize }),
    dial: hs.canvas.create({ x: 0, y: 0, ...segment }),
  }

  const draw = (device: HSStreamDeckDevice, { slot, elements }: Drawing): void => {
    const name = slotName(slot)
    const drawn = JSON.stringify(elements)
    if (shown.get(name) === drawn) return
    const image = canvases[slot.kind].replaceElements(elements).imageFromCanvas()
    if (!image) throw new Error(`Could not draw the deck's ${name}`)
    if (slot.kind === "dial") device.setScreenImage(slot.number, image)
    else device.setButtonImage(slot.number, image)
    shown.set(name, drawn)
  }

  return {
    show: (device, face) => {
      if (face.backlight !== shownBacklight) device.setBrightness(face.backlight)
      shownBacklight = face.backlight

      for (const drawing of face.drawings) draw(device, drawing)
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
    .onButton((_, button, isDown) =>
      handle({ kind: "button", number: button as ButtonNumber }, isDown ? "pressed" : "released"),
    )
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

// Keeps the deck's state up with the screens' sleep and the Mac's lock
function followPower(state: OwnStateKeeper): void {
  hs.power.on("screensDidSleep", () => state.power({ asleep: true }))
  hs.power.on("screensDidWake", () => state.power({ asleep: false }))
  hs.power.on("screensDidLock", () => state.power({ locked: true }))
  hs.power.on("screensDidUnlock", () => state.power({ locked: false }))
  state.power({ locked: hs.power.isScreenLocked })
}

// Gives a Stream Deck Plus the layers' controls, whenever one is connected
export function startDeck(listed: Layer[]): void {
  const state = createOwnState(() => update(state.current()))
  const layers = createLayers(listed, { ...surroundings(), ...state.current() })
  const display = createDisplay()
  let device: HSStreamDeckDevice | null = null
  let style: Style = hs.hostinfo.interfaceStyle()

  const find = (slot: Slot): Binding | null => bindingFor(layers.active(), slot, layers.state())
  const face = (): Face => ({
    backlight: backlightOf(layers.active()),
    drawings: drawings(layers.active(), {
      style,
      turned: state.turned(),
      time: new Date(),
      deck: layers.state(),
    }),
  })
  const show = soon(
    () => device && display.show(device, face()),
    (error) => reportError(`Could not show the deck: ${error}`),
  )
  const showAfresh = (): void => {
    display.forget()
    show()
  }

  const update = (change: Partial<DeckState>): void => {
    if (layers.update(change)) logLayers(layers.active())
    show()
  }
  followSurroundings(update, state)
  hs.hostinfo.on("interfaceStyle", () => {
    style = hs.hostinfo.interfaceStyle()
    show()
  })
  hs.power.on("systemDidWake", () => {
    state.refresh()
    showAfresh()
  })
  everyMinute(show)
  followPower(state)
  for (const level of levelsShown(listed)) level.watch(show)

  followDevice(
    (connected) => {
      device = connected
      logLayers(layers.active())
      listenTo(connected, createDeckInteraction(createGestureHandler(find, log), state), show)
      showAfresh()
    },
    () => {
      device = null
      state.forget()
    },
  )
}
