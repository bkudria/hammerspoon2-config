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

export interface Look {
  // The system font, when left out
  textFont?: string
  textSize: number
  textColor: { hex: string }
}

const largeRed: Look = { textFont: "Futura-Bold", textSize: 200, textColor: { hex: "#fb4934" } }
const fill = { hex: "#282828", alpha: 0.9 }
const cornerRadius = 10
const fadeSeconds = 0.15
const shownSeconds = 2

function draw(message: string, { textColor, ...font }: Look): HSCanvas | null {
  const screen = hs.screen.main() ?? hs.screen.primary()
  if (!screen) return null

  const canvas = hs.canvas.create(screen.fullFrame)
  const measured = canvas.minimumTextSize(font, message)
  if (!("w" in measured)) {
    canvas.destroy()
    throw new Error(`Could not measure "${message}" at ${font.textSize} points`)
  }
  const { box, text } = overlayFrames(screen.fullFrame, measured, font.textSize / 2)

  return canvas
    .setFrame(box)
    .level("overlay")
    .behaviorList(["canJoinAllSpaces", "fullScreenAuxiliary"])
    .ignoreMouseEvents(true)
    .appendElements([
      { type: "rectangle", action: "fill", fillColor: fill, roundedRectRadii: cornerRadius },
      { type: "text", text: message, frame: text, ...font, textColor, textAlignment: "center" },
    ])
    .show(fadeSeconds)
}

let current: { canvas: HSCanvas; timer: HSTimer } | null = null

// Shows a message in a box for a moment, in place of any message still showing.
export function showOverlay(message: string): void {
  current?.timer.stop()
  current?.canvas.destroy()
  current = null

  const canvas = draw(message, largeRed)
  if (!canvas) return

  const timer = hs.timer.doAfter(shownSeconds, () => {
    canvas.destroy(fadeSeconds)
    if (current?.canvas === canvas) current = null
  })
  current = { canvas, timer }
}

// The sign that the config broke as it loaded or started
export function showBroken(): void {
  showOverlay("!!!")
}

// Shows a message in a box until the function it returns is called. A message shown for a moment doesn't replace it.
export function holdOverlay(message: string, look: Look): () => void {
  const canvas = draw(message, look)
  return () => canvas?.destroy(fadeSeconds)
}
