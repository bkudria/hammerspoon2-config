import { runAppleScript } from "./applescript"
import { chrome } from "./apps/chrome"
import { reportError } from "./report"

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
  openInFront: () => Promise<boolean>,
  whenTabMade: () => void = () => {},
): Promise<void> {
  if (await makeTab()) return whenTabMade()
  if (!(await openInFront())) throw new Error("Chrome could not be opened")
}

// An address handed to Chrome while it starts can get a window of its own, beside the empty one that Chrome starts with.
// Handed over after that window is there, it takes the place of the empty tab.
export async function openOnceStarted(
  isRunning: boolean,
  start: () => Promise<unknown>,
  open: () => boolean,
  reportFailure: (message: string) => void = reportError,
): Promise<boolean> {
  if (!isRunning) {
    try {
      await start()
    } catch (error) {
      reportFailure(`Waiting for Chrome to start failed: ${error}`)
    }
  }
  return open()
}

const startLimitSeconds = 10

// Gives up quietly: Chrome can start without a window, as when it asks which profile to use
const waitForWindowScript = `
  set deadline to (current date) + ${startLimitSeconds}
  tell application "Google Chrome"
    repeat until (window 1 exists) or (current date) > deadline
      delay 0.05
    end repeat
  end tell
`

async function startChrome(): Promise<void> {
  if (await hs.application.launchOrFocus(chrome.bundleID)) await runAppleScript(waitForWindowScript)
}

function openChromeAt(url: string): Promise<boolean> {
  return openOnceStarted(hs.application.matchingBundleID(chrome.bundleID) !== null, startChrome, () =>
    hs.urlevent.openURLWithBundle(url, chrome.bundleID),
  )
}

// Moves the focus from the address bar to the page. Without an app to take it, the key would go to the app in front.
function focusPage(): void {
  const running = hs.application.matchingBundleID(chrome.bundleID)
  if (running) hs.eventtap.keyStroke([], "tab", running)
}

// Brings Chrome forward only when it is closed or has no window
function openInBackground(url: string): Promise<void> {
  return openInTab(
    () => madeTab(backgroundTabScript(url)),
    () => openChromeAt(url),
    focusPage,
  )
}

function openFile(path: string): Promise<void> {
  return openInTab(
    () => madeTab(fileTabScript(path)),
    () => openChromeAt(fileURL(path)),
  )
}

function reportFailedOpening(error: unknown): void {
  console.error(`A link or file failed to open: ${error}`)
}

// Opens web links in Chrome, behind the app in front when Chrome has a window, and files opened with Hammerspoon 2,
// which bring Chrome forward.
// Makes Hammerspoon 2 the default browser. The default app for HTML files is set in Finder.
export function startLinks(): void {
  hs.urlevent.httpCallback = (_scheme, _host, _params, fullURL) => {
    openInBackground(fullURL).catch(reportFailedOpening)
  }
  hs.onOpenFile = (path) => {
    openFile(path).catch(reportFailedOpening)
  }
  if (!hs.urlevent.setDefaultHandler("http", hs.appinfo.bundleIdentifier)) {
    console.error("Hammerspoon 2 could not become the default browser")
  }
}
