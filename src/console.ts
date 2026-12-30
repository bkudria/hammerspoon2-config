const consoleTitle = "Console"

interface Titled {
  pid: number
  title: string | null
}

export function isConsole({ pid, title }: Titled, hammerspoonPid: number): boolean {
  return pid === hammerspoonPid && title === consoleTitle
}

interface Stacked {
  pid: number
  isStandard: boolean
}

// Where the focus goes once the console has closed: the window in front that is not Hammerspoon 2's own
export function windowBehind<W extends Stacked>(ordered: W[], hammerspoonPid: number): W | null {
  return ordered.find((window) => window.isStandard && window.pid !== hammerspoonPid) ?? null
}

// Opens the console or brings it to the front, and closes it when it has the focus
export function toggleConsole(): void {
  const hammerspoon = hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
  const focused = hs.window.focusedWindow()
  if (!hammerspoon || !focused || !isConsole(focused, hammerspoon.pid)) {
    hs.openConsole()
    return
  }

  hs.closeConsole()
  // Closing the console leaves Hammerspoon 2 in front with no window, and the keyboard with it
  windowBehind(hs.window.orderedWindows(), hammerspoon.pid)?.focus()
}
