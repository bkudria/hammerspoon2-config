import { block, buttonElements, buttonSize, textFont } from "./deckface"
import type { Tile } from "./decklayers"
import { gruvbox, type Palette } from "./gruvbox"
import type { Session } from "../sessions"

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
const widestStep = 18
const row = { y: 88, h: 14 }

// A block for each session, side by side in the middle, and narrower when there are many
function marks(sessions: Session[], palette: Palette): HSCanvasElement[] {
  const step = Math.min(widestStep, (buttonSize.w - 2 * margin) / sessions.length)
  const w = step * 0.75
  const left = (buttonSize.w - (sessions.length * step - (step - w))) / 2
  return sessions.map(({ status }, index) => block(colorOf(status, palette), { x: left + index * step, w, ...row }))
}

function number(text: string, palette: Palette): HSCanvasElement {
  return {
    type: "text",
    text,
    textFont,
    textSize: 48,
    textAlignment: "center",
    textColor: { hex: palette.text },
    frame: { x: 0, y: 14, w: buttonSize.w, h: 64 },
  }
}

// How many sessions there are, and the status of each
export const sessionsTile: Tile = ({ deck: { sessions }, style }) => {
  const palette = gruvbox[style]
  if (!sessions) return [block(palette.background), number("–", palette)]
  if (sessions.length === 0) return buttonElements(null, style)
  return [block(palette.background), number(`${sessions.length}`, palette), ...marks(sessions, palette)]
}
