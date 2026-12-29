import { block, buttonElements, buttonSize, textFont } from "./deckface"
import { buttonNumbers, type LayerButtons, type DeckState, type Tile } from "./decklayers"
import { gruvbox, type Palette, type Style } from "./gruvbox"
import { byUrgency, focusSession, needsAttention, type Session } from "../sessions"

// More saturated than gruvbox's, to tell apart at a glance
const statusColors: Record<Style, Record<string, string>> = {
  dark: { working: "#ff7300", waiting: "#ffc800", done: "#4cd100", error: "#ff1f1f" },
  light: { working: "#f56200", waiting: "#eba900", done: "#3aa600", error: "#e60012" },
}

const colorOf = (status: string, style: Style): string => statusColors[style][status] ?? gruvbox[style].faint

const circle = (hex: string, center: { x: number; y: number }, radius: number): HSCanvasElement => ({
  type: "circle",
  action: "fill",
  fillColor: { hex },
  center,
  radius,
})

type Blinking = Pick<DeckState, "blink" | "slowBlink">

// A session that is done can wait longer than the others that need attention, so it blinks slowly
function isHidden(status: string, { blink, slowBlink }: Blinking): boolean {
  return needsAttention(status) && (status === "done" ? slowBlink : blink)
}

// The mascot blinks with the fastest of the sessions
function isMascotHidden(sessions: Session[], { blink, slowBlink }: Blinking): boolean {
  const needing = sessions.filter(({ status }) => needsAttention(status))
  return needing.some(({ status }) => status !== "done") ? blink : slowBlink
}

const margin = 6
const widestStep = 46
const circlesAt = 80

// A circle for each session, side by side in the middle, and smaller when there are many.
// Those that a blink hides are left out.
function circles(sessions: Session[], style: Style, blinking: Blinking): HSCanvasElement[] {
  const step = Math.min(widestStep, (buttonSize.w - 2 * margin) / sessions.length)
  const first = (buttonSize.w - (sessions.length - 1) * step) / 2
  return sessions.flatMap(({ status }, index) => {
    if (isHidden(status, blinking)) return []
    return circle(colorOf(status, style), { x: first + index * step, y: circlesAt }, step * 0.43)
  })
}

// Claude Code's mascot as its banner draws it, where each mark is twice as tall as it is wide
const mascot = [
  "   ############   ",
  "   ## ###### ##   ",
  " ################ ",
  "   ############   ",
  "    # #    # #    ",
]
const mascotColor = "#d77757"
const mark = { w: 3, h: 6 }
const mascotTop = 14

function mascotBlocks(): HSCanvasElement[] {
  const left = (buttonSize.w - (mascot[0]?.length ?? 0) * mark.w) / 2
  return mascot.flatMap((row, line) =>
    [...row.matchAll(/#+/g)].map(({ 0: run, index }) =>
      block(mascotColor, { x: left + index * mark.w, y: mascotTop + line * mark.h, w: run.length * mark.w, h: mark.h }),
    ),
  )
}

const dash = (palette: Palette): HSCanvasElement => ({
  type: "text",
  text: "–",
  textFont,
  textSize: 48,
  textAlignment: "center",
  textColor: { hex: palette.text },
  frame: { x: 0, y: 26, w: buttonSize.w, h: 64 },
})

// The mascot, over the status of each session
export const sessionsTile: Tile = ({ deck, style }) => {
  const { sessions } = deck
  const palette = gruvbox[style]
  if (!sessions) return [block(palette.background), dash(palette)]
  if (sessions.length === 0) return buttonElements(null, style)
  const above = isMascotHidden(sessions, deck) ? [] : mascotBlocks()
  return [block(palette.background), ...above, ...circles(sessions, style, deck)]
}

const statusAt = { x: buttonSize.w / 2, y: 24 }
const statusRadius = 8

// What a session is called on its button: by its folder, where that has a name
const titleOf = ({ folder, name }: Session): string => folder || name

const title = (session: Session, palette: Palette): HSCanvasElement => ({
  type: "text",
  text: titleOf(session),
  textFont,
  textSize: 18,
  textAlignment: "center",
  textColor: { hex: palette.text },
  frame: { x: 6, y: 42, w: buttonSize.w - 12, h: 72 },
})

// A session's status over the name of its folder, as they are now. A status that a blink hides is left out.
function sessionTile(id: string): Tile {
  return ({ deck, style }) => {
    const session = deck.sessions?.find((found) => found.id === id)
    if (!session) return buttonElements(null, style)

    const palette = gruvbox[style]
    const hidden = isHidden(session.status, deck)
    const status = circle(colorOf(session.status, style), statusAt, statusRadius)
    return [block(palette.background), ...(hidden ? [] : [status]), title(session, palette)]
  }
}

// A button for each session, the most urgent first, which jumps to it
export function createSessionButtons(jump: (id: string) => void | Promise<unknown>) {
  return ({ sessions }: Pick<DeckState, "sessions">): LayerButtons =>
    Object.fromEntries(
      byUrgency(sessions ?? [])
        .slice(0, buttonNumbers.length)
        .map((session, index) => [
          index + 1,
          {
            label: titleOf(session),
            tile: sessionTile(session.id),
            press: () => jump(session.id),
            gone: ({ sessions: now }: DeckState) => !now?.some(({ id }) => id === session.id),
          },
        ]),
    )
}

export const sessionButtons = createSessionButtons(focusSession)
