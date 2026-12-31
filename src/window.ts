export function maximize(): boolean {
  return hs.window.maximize(hs.window.focusedWindow())
}

type Frame = Pick<HSRect, "x" | "y" | "w" | "h">

function isSame(one: Frame, other: Frame): boolean {
  return one.x === other.x && one.y === other.y && one.w === other.w && one.h === other.h
}

// What moving a window to the neighboring screen takes, or null when there is no screen on that side
export function windowMove<Screen>(
  window: Frame,
  screen: Frame,
  neighbor: Screen | null,
): { to: Screen; fill: boolean } | null {
  // At its own size, a window that fills one screen would not fill a screen of another shape
  return neighbor && { to: neighbor, fill: isSame(window, screen) }
}

export function moveToScreen(side: "left" | "right"): () => boolean {
  return () => {
    const window = hs.window.focusedWindow()
    const frame = window?.frame
    const screen = window?.screen
    if (!window || !frame || !screen) return false

    const move = windowMove(frame, screen.frame, side === "left" ? screen.toWest() : screen.toEast())
    if (!move) return true

    return move.fill
      ? window.moveAndResize(move.to.frame)
      : window.moveToScreen(move.to, { resize: false, ensureInBounds: true })
  }
}
