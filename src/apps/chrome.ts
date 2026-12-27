import { runAppleScript } from "../applescript"
import type { App } from "../apps"
import { tabArrows } from "../tabs"

export const chrome = {
  bundleID: "com.google.Chrome",
  arrows: tabArrows,
  // macOS's own shortcut for an app's next window
  whenFrontmost: () => hs.eventtap.keyStroke(["cmd"], "`"),
  // The texts typed are commands of SurfingKeys, an extension
  buttons: {
    playpause: () => hs.eventtap.keyStroke([], "space"),
    tapup: () => hs.eventtap.keyStrokes("!rUp"),
    tapdown: () => hs.eventtap.keyStrokes("!rDown"),
    // Scrolls a page down
    tapleft: () => hs.eventtap.keyStrokes("!rLeft"),
    // Closes the tab, or on Imgur goes to the next item
    tapright: () => hs.eventtap.keyStrokes("!rRight"),
    // Reopens the tab closed last
    back: () => hs.eventtap.keyStroke(["cmd", "shift"], "t"),
    // Removes what sticks to the page as it scrolls
    mute: () => hs.eventtap.keyStrokes("__"),
    // Zoom the page in and out
    plus: () => hs.eventtap.keyStrokes("zi"),
    minus: () => hs.eventtap.keyStrokes("zo"),
    // Reloads the page without its cache
    screen: () => hs.eventtap.keyStroke(["cmd", "shift"], "r"),
  },
} satisfies App

// Makes no tab while Chrome is closed or has no window, and answers whether it made one.
// Chrome refers to the tab by its id, so newTab stays the tab made here when another becomes active.
function newTabScript(...steps: string[]): string {
  return `
    if running of application "Google Chrome" then
      tell application "Google Chrome"
        if window 1 exists then
          tell window 1
            set newTab to make new tab
            ${steps.join("\n")}
            return true
          end tell
        end if
      end tell
    end if
    return false
  `
}

// Any app can hand over an address, so it must not be able to end the string that it is put in
function withoutQuotes(url: string): string {
  return url.replace(/["\\]/g, encodeURIComponent)
}

const loadLimitSeconds = 5

// Navigating by JavaScript keeps Chrome behind the app in front: https://apple.stackexchange.com/a/413088/218767
export function backgroundTabScript(url: string): string {
  return newTabScript(
    `set deadline to (current date) + ${loadLimitSeconds}`,
    "repeat while (loading of newTab)",
    `if (current date) > deadline then error "Chrome's new tab was still loading after ${loadLimitSeconds} seconds"`,
    "delay 0.01",
    "end repeat",
    `execute newTab javascript "document.location.href = \\"${withoutQuotes(url)}\\";"`,
  )
}

function fileURL(path: string): string {
  return `file://${path.split("/").map(encodeURIComponent).join("/")}`
}

// Chrome lets no page go to a file by JavaScript, so the tab is given the address itself, which brings Chrome forward
export function fileTabScript(path: string): string {
  return newTabScript(`set URL of newTab to "${fileURL(path)}"`)
}

async function madeTab(script: string): Promise<boolean> {
  return (await runAppleScript(script)) === true
}

// A script that failed may have made its tab already, so only one that answers that it made none is followed up
export async function openInTab(
  makeTab: () => Promise<boolean>,
  openInFront: () => boolean,
  whenTabMade: () => void = () => {},
): Promise<void> {
  if (await makeTab()) return whenTabMade()
  if (!openInFront()) throw new Error("Chrome could not be opened")
}

// Starts Chrome, or gives it a window, as needed
function openChromeAt(url: string): boolean {
  return hs.urlevent.openURLWithBundle(url, chrome.bundleID)
}

// Moves the focus from the address bar to the page. Without an app to take it, the key would go to the app in front.
function focusPage(): void {
  const running = hs.application.matchingBundleID(chrome.bundleID)
  if (running) hs.eventtap.keyStroke([], "tab", running)
}

// Brings Chrome forward only when it is closed or has no window
export function openInBackground(url: string): Promise<void> {
  return openInTab(
    () => madeTab(backgroundTabScript(url)),
    () => openChromeAt(url),
    focusPage,
  )
}

export function openFile(path: string): Promise<void> {
  return openInTab(
    () => madeTab(fileTabScript(path)),
    () => openChromeAt(fileURL(path)),
  )
}
