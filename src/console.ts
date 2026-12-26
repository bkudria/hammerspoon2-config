const consoleTitle = "Console"

export function consoleWindow<W extends { title: string | null }>(hammerspoonWindows: W[]): W | null {
  return hammerspoonWindows.find((window) => window.title === consoleTitle) ?? null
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
  if (!hammerspoon || !consoleWindow(hammerspoon.allWindows)) {
    hs.openConsole()
    return
  }

  const hadFocus = hammerspoon.isActive
  hs.closeConsole()
  // Closing the console leaves Hammerspoon 2 in front with no window, and the keyboard with it
  if (hadFocus) windowBehind(hs.window.orderedWindows(), hammerspoon.pid)?.focus()
}
