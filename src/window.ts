export function maximize(): boolean {
  return hs.window.maximize(hs.window.focusedWindow())
}

// What moving a window to the neighboring screen takes, or null when there is no screen on that side
export function windowMove<Screen>(
  fillsScreen: boolean,
  neighbor: Screen | null,
): { to: Screen; fill: boolean } | null {
  // At its own size, a window that fills one screen would not fill a screen of another shape
  return neighbor && { to: neighbor, fill: fillsScreen }
}

export function moveToScreen(side: "left" | "right"): () => boolean {
  return () => {
    const window = hs.window.focusedWindow()
    const frame = window?.frame
    const screen = window?.screen
    if (!window || !frame || !screen) return false

    const move = windowMove(frame.equals(screen.frame), side === "left" ? screen.toWest() : screen.toEast())
    if (!move) return true

    return move.fill
      ? window.moveAndResize(move.to.frame)
      : window.moveToScreen(move.to, { resize: false, ensureInBounds: true })
  }
}
