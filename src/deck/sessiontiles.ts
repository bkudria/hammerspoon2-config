import { block, buttonSize, textFont } from "./deckface"
import { type Button, buttonNumbers, type DeckState, type LayerButtons } from "./decklayers"
import { gruvbox, type Palette } from "./gruvbox"
import { iconElements, type IconName } from "./icons"
import { byUrgency, focusSession, type Ranked, type Session, sessions } from "../sessions"

// How each status shows: the color that fills its button, and the icon on that
const marks: Record<Ranked["status"], { color: keyof Palette; icon: IconName }> = {
  error: { color: "orange", icon: "cross" },
  waiting: { color: "blue", icon: "question" },
  idle: { color: "faint", icon: "bulb" },
  background: { color: "purple", icon: "hourglass" },
  done: { color: "aqua", icon: "check" },
}

type Blinking = Pick<DeckState, "blink" | "slowBlink">

// The blink that leaves a session's fill out: a quick one while it is waiting, and a slow one while it is done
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

const nameSize = 18
// Iosevka's letters at that size, which are all of one width
const letter = { w: 9, h: 21 }
const nameMargin = 6
const lineLength = Math.floor((buttonSize.w - 2 * nameMargin) / letter.w)
const mostLines = 3
const breaksAfter = ["-", "_", ".", " "]

// Where the first line of a text ends: after the last mark that the line has room for, or where the line is full
function lineEnd(text: string): number {
  const line = text.slice(0, lineLength)
  const mark = Math.max(...breaksAfter.map((kind) => line.lastIndexOf(kind)))
  return mark > 0 ? mark + 1 : lineLength
}

function linesOf(text: string): string[] {
  if (text.length <= lineLength) return [text]
  const end = lineEnd(text)
  return [text.slice(0, end).trimEnd(), ...linesOf(text.slice(end))]
}

// The lines that there is room for, the last ending in an ellipsis where the text goes on
function shortened(lines: string[]): string[] {
  if (lines.length <= mostLines) return lines
  const isLast = (index: number): boolean => index === mostLines - 1
  return lines.slice(0, mostLines).map((line, index) => (isLast(index) ? `${line.slice(0, lineLength - 1)}…` : line))
}

// Keeps the fill clear of the letters that reach below the line
const gapBelowName = 4

interface Fill {
  hex: string
  icon?: IconName
}

interface Look {
  background: string
  name: string
  // Null leaves the fill out
  fill: Fill | null
}

// Of the height of the fill
const iconShare = 0.75
const largestIcon = 60

// The button from the top given down, in the fill's color, with its icon in the middle in the color of the background
function filled({ hex, icon }: Fill, top: number, background: string): HSCanvasElement[] {
  const height = buttonSize.h - top
  const fill = block(hex, { x: 0, y: top, w: buttonSize.w, h: height })
  if (!icon) return [fill]
  const size = Math.min(largestIcon, iconShare * height)
  return [fill, ...iconElements(icon, { x: buttonSize.w / 2, y: top + height / 2, size, hex: background })]
}

// The title at the top, broken into lines here so that the rest of the button below it can be filled
function tileOf(title: string, look: Look): HSCanvasElement[] {
  const lines = shortened(linesOf(title))
  const nameHeight = lines.length * letter.h
  return [
    block(look.background),
    ...(look.fill ? filled(look.fill, nameHeight + gapBelowName, look.background) : []),
    {
      type: "text",
      text: lines.join("\n"),
      textFont,
      textSize: nameSize,
      textAlignment: "center",
      textColor: { hex: look.name },
      // As wide as the button, so that a full line is not broken again
      frame: { x: 0, y: 0, w: buttonSize.w, h: nameHeight },
    },
  ]
}

// What a session is called on its button: by its folder, where that has a name
const titleOf = ({ folder, name }: Session): string => folder || name

// The session's name over a fill in the color of its status, with the icon of its status, which jumps to it
function sessionButton(session: Ranked, jump: Jump): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ deck, style }) => {
      const palette = gruvbox[style]
      const { color, icon } = marks[session.status]
      const fill = inBlink(session.status, deck) ? null : { hex: palette[color], icon }
      return tileOf(title, { background: palette.background, name: palette.text, fill })
    },
    press: () => jump(session.id),
  }
}

// The same in one gray and without an icon, as its status may have changed since. It dismisses the stale sessions.
function staleButton(session: Ranked, dismiss: () => void): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ style }) => {
      const { background, faint } = gruvbox[style]
      return tileOf(title, { background, name: faint, fill: { hex: faint } })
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
