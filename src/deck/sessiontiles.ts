import { block, buttonElements, buttonSize, textFont } from "./deckface"
import type { Tile } from "./decklayers"
import { gruvbox, type Palette } from "./gruvbox"
import { needsAttention, type Session } from "../sessions"

function colorOf(status: string, palette: Palette): string {
  const colors: Record<string, string> = {
    working: palette.accent,
    waiting: palette.yellow,
    done: palette.green,
    error: palette.red,
  }
  return colors[status] ?? palette.faint
}

const margin = 12
const widestStep = 26
const circlesAt = 90

// A circle for each session, side by side in the middle, and smaller when there are many.
// In a blink, those of the sessions that need attention are left out.
function circles(sessions: Session[], palette: Palette, blink: boolean): HSCanvasElement[] {
  const step = Math.min(widestStep, (buttonSize.w - 2 * margin) / sessions.length)
  const first = (buttonSize.w - (sessions.length - 1) * step) / 2
  return sessions.flatMap(({ status }, index) => {
    if (blink && needsAttention(status)) return []
    return {
      type: "circle",
      action: "fill",
      fillColor: { hex: colorOf(status, palette) },
      center: { x: first + index * step, y: circlesAt },
      radius: step * 0.4,
    }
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
const mark = { w: 5, h: 10 }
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

// The mascot, over the status of each session. In a blink, the mascot is left out.
export const sessionsTile: Tile = ({ deck: { sessions, blink }, style }) => {
  const palette = gruvbox[style]
  if (!sessions) return [block(palette.background), dash(palette)]
  if (sessions.length === 0) return buttonElements(null, style)
  return [block(palette.background), ...(blink ? [] : mascotBlocks()), ...circles(sessions, palette, blink)]
}
