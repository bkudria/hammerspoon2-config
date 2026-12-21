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

const oledUuid = "7AD41316-E066-4DC9-85A5-8BB89406EC5F"
const cloakSeconds = 5
const uncloakSeconds = 0.5
const unusedSeconds = 5 * 60
const settleSeconds = 0.01

let current: HSCanvas | null = null
let waiting: HSTimer | null = null
let settling: HSTimer | null = null

function findOled(): HSScreen | null {
  return hs.screen.all().find(({ uuid }) => uuid === oledUuid) ?? null
}

function mayCloakNow(oled: HSScreen): boolean {
  const focused = hs.window.focusedWindow()?.screen ?? null
  return mayCloak(oled, { focused, pointer: hs.mouse.getCurrentScreen() }, savedMode())
}

function cover(oled: HSScreen, fadeSeconds: number): void {
  current = hs.canvas
    .create(oled.fullFrame)
    .level("screenSaver")
    .behaviorList(["canJoinAllSpaces", "stationary", "fullScreenAuxiliary"])
    .ignoreMouseEvents(false)
    .clickActivating(false)
    .appendElements([{ type: "rectangle", action: "fill", fillColor: { white: 0 } }])
    .show(fadeSeconds)
}

function waitForDisuse(): void {
  waiting?.stop()
  waiting = hs.timer.doAfter(unusedSeconds, cloak)
}

// Fades the OLED screen to black, to spare it from burn-in, unless it is in use or media mode is on
export function cloak(): boolean {
  // First, so that a failure below doesn't end the cloaking
  waitForDisuse()

  const oled = findOled()
  if (!oled) return false
  if (current || !mayCloakNow(oled)) return true

  cover(oled, cloakSeconds)
  console.log("Cloak: covered the OLED screen")
  return true
}

export function uncloak(): void {
  waitForDisuse()
  if (!current) return

  current.destroy(uncloakSeconds)
  current = null
  console.log("Cloak: uncovered the OLED screen")
}

function uncloakIfInUse(): void {
  const oled = findOled()
  if (oled && !mayCloakNow(oled)) uncloak()
}

// One change of focus is several events, and the focused window is only right after the last of them
function onWindowEvent(): void {
  settling?.stop()
  settling = hs.timer.doAfter(settleSeconds, uncloakIfInUse)
}

function followScreens(): void {
  uncloakIfInUse()
  if (!current) return

  current.destroy()
  current = null
  const oled = findOled()
  if (oled) cover(oled, 0)
}

export function startCloaking(): void {
  waitForDisuse()

  const windows = hs.windowfilter.defaultFilter
  windows.on("windowFocused", onWindowEvent)
  windows.on("windowUnfocused", onWindowEvent)
  windows.on("windowMoved", onWindowEvent)

  hs.screen.on("change", followScreens)
  onModeChange((mode) => {
    if (mode === "media") uncloak()
  })
}
