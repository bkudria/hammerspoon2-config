import { createDelay } from "./delay"
import { type Mode, onModeChange, savedMode } from "./mode"

type ScreenId = Pick<HSScreen, "uuid">

interface ScreenUsage {
  focused: ScreenId | null
  pointer: ScreenId | null
}

export function isInUse(screen: ScreenId, { focused, pointer }: ScreenUsage): boolean {
  return [focused, pointer].some((holding) => holding?.uuid === screen.uuid)
}

export function mayCloak(screen: ScreenId, usage: ScreenUsage, mode: Mode | null): boolean {
  return mode !== "media" && !isInUse(screen, usage)
}

type Point = Pick<HSPoint, "x" | "y">

interface PlacedWindow {
  screen: ScreenId | null
  frame: Pick<HSRect, "x" | "y" | "w" | "h"> | null
}

function holds({ frame }: PlacedWindow, { x, y }: Point): boolean {
  return frame !== null && x >= frame.x && x < frame.x + frame.w && y >= frame.y && y < frame.y + frame.h
}

// Takes the windows front to back. One under the pointer comes before the others on the screen.
export function windowToActivate<Window extends PlacedWindow>(
  windows: Window[],
  screen: ScreenId,
  pointer: Point,
): Window | null {
  return (
    windows.find((window) => holds(window, pointer)) ??
    windows.find((window) => window.screen?.uuid === screen.uuid) ??
    null
  )
}

// "started covered" when the config started, and the screen was covered when it last ran
type CloakEvent =
  | "started covered"
  | "wait ended"
  | "cloak key"
  | "uncloak key"
  | "cover clicked"
  | "media mode"
  | "windows settled"
  | "screens changed"

// "free" when the screen may be cloaked
type OledStatus = "free" | "kept visible" | "disconnected"

interface CloakResponse {
  // "replace" fits the cover to where the screen is now
  cover: "leave" | "put back" | "fade in" | "fade out" | "replace" | "remove"
  restartWait: boolean
}

// What each event does to the cover over the OLED screen, and to the wait that ends in covering it.
// The status is read only where it matters, so that uncovering by hand works even if reading it fails.
export function cloakResponse(event: CloakEvent, covered: boolean, readStatus: () => OledStatus): CloakResponse {
  const uncover: CloakResponse = { cover: covered ? "fade out" : "leave", restartWait: true }

  switch (event) {
    case "started covered":
      return { cover: readStatus() === "free" ? "put back" : "leave", restartWait: false }

    case "wait ended":
    case "cloak key":
      return { cover: !covered && readStatus() === "free" ? "fade in" : "leave", restartWait: event === "cloak key" }

    case "uncloak key":
    case "cover clicked":
    case "media mode":
      return uncover

    case "windows settled":
      return readStatus() === "kept visible" ? uncover : { cover: "leave", restartWait: false }

    case "screens changed": {
      const status = readStatus()
      if (status === "kept visible") return uncover
      if (!covered) return { cover: "leave", restartWait: false }
      return { cover: status === "free" ? "replace" : "remove", restartWait: false }
    }
  }
}

const coveredSetting = "cloak.covered"
const cloakSeconds = 5
const uncloakSeconds = 0.5
const unusedSeconds = 5 * 60
const settleSeconds = 0.01

let oledUuid: string | null = null
let current: HSCanvas | null = null
const disuse = createDelay()
const settling = createDelay()

function findOled(): HSScreen | null {
  return hs.screen.all().find(({ uuid }) => uuid === oledUuid) ?? null
}

function readOledStatus(): OledStatus {
  const oled = findOled()
  if (!oled) return "disconnected"

  const focused = hs.window.focusedWindow()?.screen ?? null
  return mayCloak(oled, { focused, pointer: hs.mouse.getCurrentScreen() }, savedMode()) ? "free" : "kept visible"
}

function saveCovered(): void {
  hs.userdefaults.set(coveredSetting, current !== null)
}

function activateClickedWindow(): void {
  const oled = findOled()
  if (!oled) return

  const pointer = hs.mouse.absolutePosition() as Point
  windowToActivate(hs.window.orderedWindows(), oled, pointer)?.focus()
}

function onCoverClick(): void {
  // First, so that the screen is uncovered even if no window can be activated
  respondTo("cover clicked")
  activateClickedWindow()
}

function cover(fadeSeconds: number): void {
  const oled = findOled()
  if (!oled) return

  current = hs.canvas
    .create(oled.fullFrame)
    .level("screenSaver")
    .behaviorList(["canJoinAllSpaces", "stationary", "fullScreenAuxiliary"])
    .ignoreMouseEvents(false)
    .clickActivating(false)
    // The release of the button and not the press, so that the release can't reach the window underneath
    .canvasMouseEvents(false, true, false, false)
    .mouseCallback(onCoverClick)
    .appendElements([{ type: "rectangle", action: "fill", fillColor: { white: 0 } }])
    .show(fadeSeconds)
  saveCovered()
}

function uncover(fadeSeconds: number): void {
  current?.destroy(fadeSeconds)
  current = null
  saveCovered()
}

function waitForDisuse(): void {
  disuse.start(unusedSeconds, () => {
    // First, so that a failure below doesn't end the cloaking
    waitForDisuse()
    respondTo("wait ended")
  })
}

function respondTo(event: CloakEvent): void {
  const response = cloakResponse(event, current !== null, readOledStatus)
  if (response.restartWait) waitForDisuse()

  switch (response.cover) {
    case "leave":
      return
    case "put back":
      cover(0)
      console.log(`Cloak: put back the cover over the OLED screen (${event})`)
      return
    case "fade in":
      cover(cloakSeconds)
      console.log(`Cloak: covered the OLED screen (${event})`)
      return
    case "fade out":
      uncover(uncloakSeconds)
      console.log(`Cloak: uncovered the OLED screen (${event})`)
      return
    case "replace":
      uncover(0)
      cover(0)
      console.log(`Cloak: replaced the cover over the OLED screen (${event})`)
      return
    case "remove":
      uncover(0)
      console.log(`Cloak: removed the cover of the disconnected OLED screen (${event})`)
      return
  }
}

// Fades the OLED screen to black, to spare it from burn-in, unless it is in use or media mode is on.
// False when the screen is not connected.
export function cloak(): boolean {
  respondTo("cloak key")
  return findOled() !== null
}

export function uncloak(): void {
  respondTo("uncloak key")
}

// One change of focus is several events, and the focused window is only right after the last of them
function onWindowEvent(): void {
  settling.start(settleSeconds, () => respondTo("windows settled"))
}

// Takes the uuid of the OLED screen, as hs.screen gives it
export function startCloaking(oled: { uuid: string }): void {
  oledUuid = oled.uuid
  waitForDisuse()

  const windows = hs.windowfilter.defaultFilter
  windows.on("windowFocused", onWindowEvent)
  windows.on("windowUnfocused", onWindowEvent)
  windows.on("windowMoved", onWindowEvent)

  hs.screen.on("change", () => respondTo("screens changed"))
  onModeChange((mode) => {
    if (mode === "media") respondTo("media mode")
  })

  if (hs.userdefaults.get(coveredSetting) === true) {
    respondTo("started covered")
    // A cover that wasn't put back is given up, so that a later start doesn't bring it back
    saveCovered()
  }
}
