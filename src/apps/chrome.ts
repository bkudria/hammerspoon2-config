import type { Buttons } from "../remote"
import { tabArrows } from "../tabs"

export const bundleID = "com.google.Chrome"
export const arrows = tabArrows

// macOS's own shortcut for an app's next window
export const secondPress = () => hs.eventtap.keyStroke(["cmd"], "`")

// The texts typed are commands of SurfingKeys, an extension
export const buttons: Buttons = {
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
}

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
  const { success, result, raw } = await hs.osascript.applescript(script)
  if (!success) throw new Error(raw)
  return result === true
}

export async function openInBackground(url: string): Promise<void> {
  if (!(await madeTab(backgroundTabScript(url)))) return

  // Moves the focus from the address bar to the page. Without an app to take it, the key would go to the app in front.
  const chrome = hs.application.matchingBundleID(bundleID)
  if (chrome) hs.eventtap.keyStroke([], "tab", chrome)
}

export async function openFile(path: string): Promise<void> {
  await madeTab(fileTabScript(path))
}
