export function maximize(): boolean {
  return hs.window.maximize(hs.window.focusedWindow())
}

export function moveToScreen(side: "left" | "right"): () => boolean {
  return () => {
    const window = hs.window.focusedWindow()
    const frame = window?.frame
    const screen = window?.screen
    if (!window || !frame || !screen) return false

    const target = side === "left" ? screen.toWest() : screen.toEast()
    if (!target) return true

    // At its own size, a window that fills one screen would not fill a screen of another shape
    return frame.equals(screen.frame)
      ? window.moveAndResize(target.frame)
      : window.moveToScreen(target, { resize: false, ensureInBounds: true })
  }
}
