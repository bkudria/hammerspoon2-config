import { characters } from "../characters"
import { block, buttonSize, textFont } from "./deckface"
import { type Button, buttonNumbers, type DeckState, type LayerButtons } from "./decklayers"
import { gruvbox, type Palette } from "./gruvbox"
import { iconElements, type IconName } from "./icons"
import { byUrgency, type Ranked, type Session } from "../sessions"

interface Mark {
  // Fills the button
  color: keyof Palette
  // Drawn on the fill
  icon: IconName
  // Leaves the fill out
  blink?: "blink" | "slowBlink"
}

const marks: Record<Ranked["status"], Mark> = {
  error: { color: "orange", icon: "cross" },
  waiting: { color: "blue", icon: "question", blink: "blink" },
  idle: { color: "faint", icon: "bulb" },
  background: { color: "purple", icon: "hourglass" },
  done: { color: "aqua", icon: "check", blink: "slowBlink" },
}

type Blinking = Pick<DeckState, "blinking" | "blink" | "slowBlink">

function inBlink({ id, status }: Ranked, deck: Blinking): boolean {
  const { blink } = marks[status]
  return blink !== undefined && deck.blinking.includes(id) && deck[blink]
}

const callsForBlink = ({ status }: Ranked): boolean => marks[status].blink !== undefined

export const thoseToBlink = (sessions: Session[]): Ranked[] => byUrgency(sessions).filter(callsForBlink)

// The sessions as the deck has them: as they were last read, and stale while they can't be read
type Reading = Pick<DeckState, "sessions" | "sessionsStale">

// Those that have a button: the most urgent of those that are not working, for as many as there are buttons
const shown = ({ sessions }: Reading): Ranked[] => byUrgency(sessions).slice(0, buttonNumbers.length)

// Whether a nudge lights the deck now: in time with the first session that blinks, and with none blinking, for as
// long as one has failed. Stale sessions light nothing.
export function nudgeLights(deck: Reading & Pick<DeckState, "nudged"> & Blinking): boolean {
  if (!deck.nudged || deck.sessionsStale) return false
  const first = shown(deck).find((session) => callsForBlink(session) && deck.blinking.includes(session.id))
  return first ? !inBlink(first, deck) : shown(deck).some(({ status }) => status === "error")
}

const nameSize = 18
// Iosevka's letters at that size, which are all of one width
const letter = { w: 9, h: 21 }
const nameMargin = 6
const lineLength = Math.floor((buttonSize.w - 2 * nameMargin) / letter.w)
const mostLines = 3
const breaksAfter = ["-", "_", ".", " "]

// Where the first line of a text ends: after the last mark that the line has room for, or where the line is full
function lineEnd(text: string[]): number {
  const mark = text.slice(0, lineLength).findLastIndex((character) => breaksAfter.includes(character))
  return mark > 0 ? mark + 1 : lineLength
}

// The lines that there is room for, given the text's characters, the last ending in an ellipsis where the text goes on
function linesOf(text: string[], room = mostLines): string[] {
  if (text.length <= lineLength) return [text.join("")]
  const end = lineEnd(text)
  const lineTo = (last: number): string => text.slice(0, last).join("").trimEnd()
  if (room === 1) return [`${lineTo(Math.min(end, lineLength - 1))}…`]
  return [lineTo(end), ...linesOf(text.slice(end), room - 1)]
}

// Keeps the fill clear of the letters that reach below the line
const gapBelowName = 4

interface Look {
  background: string
  name: string
  fill: string
  icon?: IconName
  blinked?: boolean
}

// Of the height of the fill
const iconShare = 0.75
const largestIcon = 60

// The button from the top given down: in the fill's color, with the icon in the middle in the background's. In a blink
// the two change places, which leaves only the icon to draw.
function filled({ background, fill, icon, blinked }: Look, top: number): HSCanvasElement[] {
  const height = buttonSize.h - top
  const place = { x: buttonSize.w / 2, y: top + height / 2, size: Math.min(largestIcon, iconShare * height) }
  return [
    ...(blinked ? [] : [block(fill, { x: 0, y: top, w: buttonSize.w, h: height })]),
    ...(icon ? iconElements(icon, { ...place, hex: blinked ? fill : background }) : []),
  ]
}

// The title at the top, broken into lines here so that the rest of the button below it can be filled
function tileOf(title: string, look: Look): HSCanvasElement[] {
  const lines = linesOf(characters(title))
  const nameHeight = lines.length * letter.h
  return [
    block(look.background),
    ...filled(look, nameHeight + gapBelowName),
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
function sessionButton(session: Ranked, jump: SessionActions["jump"]): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ deck, style }) => {
      const { background, text, [marks[session.status].color]: fill } = gruvbox[style]
      const blinked = inBlink(session, deck)
      return tileOf(title, { background, name: text, fill, icon: marks[session.status].icon, blinked })
    },
    press: () => jump(session.id),
  }
}

// The same in one gray and without an icon, as its status may have changed since. It dismisses the stale sessions.
function staleButton(session: Ranked, dismiss: SessionActions["dismiss"]): Button {
  const title = titleOf(session)
  return {
    label: title,
    tile: ({ style }) => {
      const { background, faint } = gruvbox[style]
      return tileOf(title, { background, name: faint, fill: faint })
    },
    press: dismiss,
  }
}

// What a press does: jumps to the session, or dismisses them all when they are stale
export interface SessionActions {
  jump: (id: string) => void | Promise<unknown>
  dismiss: () => void
}

// A button for each session that has one, the most urgent first
export function createSessionButtons({ jump, dismiss }: SessionActions) {
  return (reading: Reading): LayerButtons =>
    Object.fromEntries(
      shown(reading).map((session, index) => [
        index + 1,
        reading.sessionsStale ? staleButton(session, dismiss) : sessionButton(session, jump),
      ]),
    )
}
