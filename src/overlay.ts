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
