import { everyMinute } from "../clock"
import { buttonSize, type Drawing, drawings, quietBacklight, segment, touchedDial } from "./deckface"
import {
  type ActiveLayer,
  backlightOf,
  type Binding,
  bindingFor,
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
  type Showing,
  type Slot,
  slotName,
  type Surroundings,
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

  return {
    gesture: (slot, gesture) => {
      const control = handler.handle(slot, gesture)?.control
      touch()
      if (control?.level && gesture.startsWith("turned")) state.turn(control)
    },
    touchStrip: touch,
  }
}

interface DeckMeans {
  surroundings: Surroundings
  // Called once, with what to tell of each change in the surroundings
  follow: (onChange: (change: Partial<Surroundings>) => void, state: OwnStateKeeper) => void
  createState: (onChange: () => void) => OwnStateKeeper
  // Called at each change in what the layers follow
  onUpdate: () => void
  log: (message: string) => void
}

interface Deck {
  active: () => ActiveLayer[]
  // What the layers follow, as they last heard of it
  state: () => DeckState
  // The part of the state that the deck works out about itself
  own: OwnStateKeeper
  // Takes the gestures of a device that has just been connected, on which nothing is held
  connect: () => DeckInteraction
}

// The deck without its device: the layers, kept up with the surroundings and with the hands on the deck
export function createDeck(listed: Layer[], means: DeckMeans): Deck {
  const { log } = means
  const own = means.createState(() => update(own.current()))
  const layers = createLayers(listed, { ...means.surroundings, ...own.current() })
  const find = (slot: Slot): Binding | null => bindingFor(layers.active(), slot)

  const logLayers = (): void => {
    const names = layers.active().map(({ name }) => name)
    log(`layers ${names.join(", ") || "none"}`)
  }

  const update = (change: Partial<DeckState>): void => {
    if (layers.update(change)) logLayers()
    means.onUpdate()
  }
  means.follow(update, own)

  return {
    active: layers.active,
    state: layers.state,
    own,
    connect: () => {
      logLayers()
      return createDeckInteraction(createGestureHandler(find, log), own)
    },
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

// The backlight of a quiet deck, which goes with the screens
export const followScreens = (): number => quietBacklight(brightness.reading(), contrast.reading())

interface Face {
  backlight: number
  drawings: Drawing[]
}

interface Display {
  show: (device: HSStreamDeckDevice, face: Face) => void
  // Has the next face sent whole
  forget: () => void
  textWidth: Showing["textWidth"]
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
    textWidth: (font, text) => {
      const measured = canvases.dial.minimumTextSize(font, text)
      if (!("w" in measured)) throw new Error(`Could not measure "${text}" at ${font.textSize} points`)
      return measured.w
    },
  }
}

const log = (message: string): void => console.info(`Deck: ${message}`)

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
  const display = createDisplay()
  let device: HSStreamDeckDevice | null = null
  let style: Style = hs.hostinfo.interfaceStyle()

  const face = (): Face => ({
    backlight: backlightOf(deck.active()),
    drawings: drawings(deck.active(), {
      style,
      time: new Date(),
      deck: deck.state(),
      textWidth: display.textWidth,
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

  const deck = createDeck(listed, {
    surroundings: surroundings(),
    follow: followSurroundings,
    createState: createOwnState,
    onUpdate: show,
    log,
  })
  hs.hostinfo.on("interfaceStyle", () => {
    style = hs.hostinfo.interfaceStyle()
    show()
  })
  hs.power.on("systemDidWake", () => {
    deck.own.refresh()
    showAfresh()
  })
  everyMinute(show)
  followPower(deck.own)
  for (const level of levelsShown(listed)) level.watch(show)

  followDevice(
    (connected) => {
      device = connected
      listenTo(connected, deck.connect(), show)
      showAfresh()
    },
    () => {
      device = null
      deck.own.forget()
    },
  )
}
