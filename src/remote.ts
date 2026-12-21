import { type App, apps, appWith } from "./apps"

declare global {
  // What the remote's buttons call, through hs2. A global keeps where this file is out of their commands.
  var remoteButton: (name: string) => void
}

const buttonNames = [
  "tapup",
  "tapdown",
  "tapleft",
  "tapright",
  "back",
  "screen",
  "playpause",
  "mute",
  "plus",
  "minus",
  "microphone",
  "power",
] as const

export type Button = (typeof buttonNames)[number]

export type Buttons = Partial<Record<Button, () => void>>

// Each is handed the running app, so that its keys can go to that app behind the others
export type ButtonsWhileRunning = Partial<Record<Button, (app: HSApplication) => void>>

export type ButtonPress =
  | { error: string }
  | { press: (app: HSApplication) => void; app: HSApplication }
  | { press?: () => void }

// What a button means in a listed app that gives it no meaning of its own
const defaults: Buttons = {
  back: () => hs.eventtap.keyStroke([], "escape"),
}

function isButton(name: string): name is Button {
  return (buttonNames as readonly string[]).includes(name)
}

// A running app that takes the button comes before the app in front.
// The name comes from outside the config, so it can be anything.
export function buttonPress(
  frontBundleID: string | null,
  name: string,
  running: (bundleID: string) => HSApplication | null = () => null,
): ButtonPress {
  if (!isButton(name)) return { error: `The remote has no button named ${name}` }

  for (const { bundleID, buttonsWhileRunning } of Object.values<App>(apps)) {
    const press = buttonsWhileRunning?.[name]
    const app = press ? running(bundleID) : null
    if (press && app) return { press, app }
  }

  const front = appWith(frontBundleID)
  const press = front ? (front.buttons?.[name] ?? defaults[name]) : undefined
  return press ? { press } : {}
}

// An error thrown through hs2 goes back to its caller, and never reaches the console
export function runButton(
  name: string,
  press: () => void,
  reportFailure: (message: string) => void = console.error,
): void {
  try {
    press()
  } catch (error) {
    reportFailure(`The remote's ${name} button failed: ${error}`)
  }
}

function pressButton(name: string): void {
  runButton(name, () => {
    const found = buttonPress(hs.application.frontmost()?.bundleID ?? null, name, (bundleID) =>
      hs.application.matchingBundleID(bundleID),
    )
    if ("error" in found) console.error(found.error)
    else if ("app" in found) found.press(found.app)
    else found.press?.()
  })
}

export function startRemote(): void {
  globalThis.remoteButton = pressButton
}
