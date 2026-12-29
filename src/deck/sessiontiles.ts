import { block, buttonSize, textFont } from "./deckface"
import { type Button, buttonNumbers, type DeckState, type LayerButtons } from "./decklayers"
import { gruvbox, type Palette } from "./gruvbox"
import { byUrgency, focusSession, type Ranked, type Session, sessions } from "../sessions"

// As iTerm colors them, with idle in the color that it gives the text and not the dot, which is done's
const colors: Record<Ranked["status"], keyof Palette> = {
  error: "red",
  waiting: "blue",
  idle: "faint",
  background: "purple",
  done: "green",
}

type Blinking = Pick<DeckState, "blink" | "slowBlink">

// The blink that leaves a session's border out: a quick one while it is waiting, and a slow one while it is done
const blinkOf: Partial<Record<string, keyof Blinking>> = { waiting: "blink", done: "slowBlink" }

function inBlink(status: string, deck: Blinking): boolean {
  const blink = blinkOf[status]
  return blink !== undefined && deck[blink]
}

const blinks = ({ status }: Session): boolean => status in blinkOf

// The sessions as the deck has them: as they were last read, and stale while they can't be read
type Reading = Pick<DeckState, "sessions" | "sessionsStale">

// Those that have a button: the most urgent of those that are not working, for as many as there are buttons
const shown = ({ sessions }: Reading): Ranked[] => byUrgency(sessions).slice(0, buttonNumbers.length)

// Stale sessions are still
const blinkingOf = (reading: Reading): Ranked[] => (reading.sessionsStale ? [] : shown(reading).filter(blinks))

export const anyBlinks = (reading: Reading): boolean => blinkingOf(reading).length > 0

// Whether a nudge lights the deck now: in time with the first session that blinks, and with none blinking, for as
// long as one has failed. Stale sessions light nothing.
export function nudgeLights(deck: Reading & Pick<DeckState, "nudged"> & Blinking): boolean {
  if (!deck.nudged || deck.sessionsStale) return false
  const [first] = blinkingOf(deck)
  return first ? !inBlink(first.status, deck) : shown(deck).some(({ status }) => status === "error")
}

const border = { width: 6, radius: 10 }

const borderIn = (hex: string): HSCanvasElement => ({
  type: "rectangle",
  action: "stroke",
  strokeColor: { hex },
  strokeWidth: border.width,
  roundedRectRadii: { xRadius: border.radius, yRadius: border.radius },
  // A line is drawn half to each side of the frame it follows
  frame: {
    x: border.width / 2,
    y: border.width / 2,
    w: buttonSize.w - border.width,
    h: buttonSize.h - border.width,
  },
})

const nameAt = 39

const nameIn = (text: string, hex: string): HSCanvasElement => ({
  type: "text",
  text,
  textFont,
  textSize: 18,
  textAlignment: "center",
  textColor: { hex },
  frame: {
    x: border.width,
    y: nameAt,
    w: buttonSize.w - 2 * border.width,
    h: buttonSize.h - nameAt - border.width,
  },
})

// What a session is called on its button: by its folder, where that has a name
const titleOf = ({ folder, name }: Session): string => folder || name

// The session's name inside a border in the color of its status, which jumps to it
function sessionButton(session: Ranked, jump: Jump): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ deck, style }) => {
      const palette = gruvbox[style]
      const bordered = inBlink(session.status, deck) ? [] : [borderIn(palette[colors[session.status]])]
      return [block(palette.background), ...bordered, nameIn(title, palette.text)]
    },
    press: () => jump(session.id),
  }
}

// The same in one gray, as its status may have changed since. It dismisses the stale sessions.
function staleButton(session: Ranked, dismiss: () => void): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ style }) => {
      const { background, faint } = gruvbox[style]
      return [block(background), borderIn(faint), nameIn(title, faint)]
    },
    press: dismiss,
  }
}

type Jump = (id: string) => void | Promise<unknown>

// A button for each session that has one, the most urgent first
export function createSessionButtons(jump: Jump, dismiss: () => void) {
  return (reading: Reading): LayerButtons =>
    Object.fromEntries(
      shown(reading).map((session, index) => [
        index + 1,
        reading.sessionsStale ? staleButton(session, dismiss) : sessionButton(session, jump),
      ]),
    )
}

export const sessionButtons = createSessionButtons(focusSession, sessions.dismiss)
