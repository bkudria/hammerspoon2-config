type ScreenId = Pick<HSScreen, "uuid">

export function isInUse(
  screen: ScreenId,
  { focused, pointer }: { focused: ScreenId | null; pointer: ScreenId | null },
): boolean {
  return [focused, pointer].some((holding) => holding?.uuid === screen.uuid)
}

const oledUuid = "7AD41316-E066-4DC9-85A5-8BB89406EC5F"
const cloakSeconds = 5
const uncloakSeconds = 0.5

let current: HSCanvas | null = null

// Fades the OLED screen to black, to spare it from burn-in, unless it is in use
export function cloak(): boolean {
  const oled = hs.screen.all().find(({ uuid }) => uuid === oledUuid)
  if (!oled) return false

  const focused = hs.window.focusedWindow()?.screen ?? null
  if (current || isInUse(oled, { focused, pointer: hs.mouse.getCurrentScreen() })) return true

  current = hs.canvas
    .create(oled.fullFrame)
    .level("screenSaver")
    .behaviorList(["canJoinAllSpaces", "stationary", "fullScreenAuxiliary"])
    .ignoreMouseEvents(false)
    .clickActivating(false)
    .appendElements([{ type: "rectangle", action: "fill", fillColor: { white: 0 } }])
    .show(cloakSeconds)
  return true
}

export function uncloak(): void {
  current?.destroy(uncloakSeconds)
  current = null
}
