interface Size {
  w: number
  h: number
}

interface Rect extends Size {
  x: number
  y: number
}

const topFraction = 1 - 1 / 1.55
const topOffset = 55

// Where a message's box goes on a screen, and where the text goes inside the box.
export function overlayFrames(screen: Rect, text: Size, padding: number): { box: Rect; text: Rect } {
  const textHeight = Math.ceil(text.h)
  const w = Math.ceil(text.w) + 2 * padding
  const h = textHeight + 2 * padding

  return {
    box: {
      x: Math.round(screen.x + (screen.w - w) / 2),
      y: Math.round(screen.y + screen.h * topFraction + topOffset),
      w,
      h,
    },
    text: { x: 0, y: padding, w, h: textHeight },
  }
}

const font = { textFont: "Futura-Bold", textSize: 200 }
const textColor = { hex: "#fb4934" }
const padding = font.textSize / 2
const fill = { hex: "#282828", alpha: 0.9 }
const cornerRadius = 10
const fadeSeconds = 0.15
const shownSeconds = 2

let current: { canvas: HSCanvas; timer: HSTimer } | null = null

// Shows a message in a box for a moment, in place of any message still showing.
export function showOverlay(message: string): void {
  const screen = hs.screen.main() ?? hs.screen.primary()
  if (!screen) return

  current?.timer.stop()
  current?.canvas.destroy()

  const canvas = hs.canvas.create(screen.fullFrame)
  const measured = canvas.minimumTextSize(font, message)
  if (!("w" in measured)) {
    canvas.destroy()
    throw new Error(`Could not measure "${message}" in ${font.textFont}`)
  }
  const { box, text } = overlayFrames(screen.fullFrame, measured, padding)

  canvas
    .setFrame(box)
    .level("overlay")
    .behaviorList(["canJoinAllSpaces", "fullScreenAuxiliary"])
    .ignoreMouseEvents(true)
    .appendElements([
      { type: "rectangle", action: "fill", fillColor: fill, roundedRectRadii: cornerRadius },
      { type: "text", text: message, frame: text, ...font, textColor, textAlignment: "center" },
    ])
    .show(fadeSeconds)

  const timer = hs.timer.doAfter(shownSeconds, () => {
    canvas.destroy(fadeSeconds)
    if (current?.canvas === canvas) current = null
  })
  current = { canvas, timer }
}
