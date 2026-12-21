const consoleTitle = "Console"

export function consoleIsOpen(titles: (string | null)[]): boolean {
  return titles.includes(consoleTitle)
}

interface Stacked {
  pid: number
  isStandard: boolean
}

// Where the focus goes once the console has closed: the window in front that is not Hammerspoon 2's own
export function windowBehind<W extends Stacked>(ordered: W[], hammerspoonPid: number): W | null {
  return ordered.find((window) => window.isStandard && window.pid !== hammerspoonPid) ?? null
}

export function toggleConsole(): void {
  const hammerspoon = hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
  const titles = hammerspoon?.allWindows.map((window) => window.title) ?? []
  if (!hammerspoon || !consoleIsOpen(titles)) return hs.openConsole()

  // Closing the console leaves Hammerspoon 2 in front with no window, and the keyboard with it
  const hadFocus = hammerspoon.isActive
  hs.closeConsole()
  if (hadFocus) windowBehind(hs.window.orderedWindows(), hammerspoon.pid)?.focus()
}
