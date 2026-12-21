export function maximize(): boolean {
  return hs.window.maximize(hs.window.focusedWindow())
}

// What moving a window to the neighboring screen takes. Null for fillsScreen means that no window has focus.
export function windowMove<Screen>(
  fillsScreen: boolean | null,
  neighbor: Screen | null,
): "no window" | "stay" | { to: Screen; fill: boolean } {
  if (fillsScreen === null) return "no window"
  if (neighbor === null) return "stay"
  // At its own size, a window that fills one screen would not fill a screen of another shape
  return { to: neighbor, fill: fillsScreen }
}

export function moveToScreen(side: "left" | "right"): () => boolean {
  return () => {
    const window = hs.window.focusedWindow()
    const frame = window?.frame
    const screen = window?.screen
    const neighbor = (side === "left" ? screen?.toWest() : screen?.toEast()) ?? null

    const move = windowMove(frame && screen ? frame.equals(screen.frame) : null, neighbor)
    if (!window || move === "no window") return false
    if (move === "stay") return true

    return move.fill
      ? window.moveAndResize(move.to.frame)
      : window.moveToScreen(move.to, { resize: false, ensureInBounds: true })
  }
}
