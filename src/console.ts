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

export function toggleConsole(): boolean {
  const hammerspoon = hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
  const open = consoleWindow(hammerspoon?.allWindows ?? [])
  if (!hammerspoon || !open) {
    hs.openConsole()
    return true
  }

  const hadFocus = hammerspoon.isActive
  // Not hs.closeConsole: it reaches the console by opening a URL, which takes the focus from the app in front
  const closed = open.close()
  // Closing the console leaves Hammerspoon 2 in front with no window, and the keyboard with it
  if (closed && hadFocus) windowBehind(hs.window.orderedWindows(), hammerspoon.pid)?.focus()
  return closed
}
