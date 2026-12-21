import { appWith } from "./apps"

declare global {
  // What the remote's buttons call, through hs2. A global keeps where this file is out of their commands.
  var remoteButton: (name: string) => void
}

const buttonNames = ["playpause", "tapup", "tapdown", "tapleft", "tapright", "back", "mute", "plus", "minus"] as const

export type Button = (typeof buttonNames)[number]

export type Buttons = Partial<Record<Button, () => void>>

// What a button means in a listed app that gives it no meaning of its own
const defaults: Buttons = {
  back: () => hs.eventtap.keyStroke([], "escape"),
}

function isButton(name: string): name is Button {
  return (buttonNames as readonly string[]).includes(name)
}

// The name comes from outside the config, so it can be anything
export function buttonPress(bundleID: string | null, name: string): { press?: () => void; error?: string } {
  if (!isButton(name)) return { error: `The remote has no button named ${name}` }

  const app = appWith(bundleID)
  const press = app ? (app.buttons?.[name] ?? defaults[name]) : undefined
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
    const { press, error } = buttonPress(hs.application.frontmost()?.bundleID ?? null, name)
    if (error) console.error(error)
    press?.()
  })
}

export function startRemote(): void {
  globalThis.remoteButton = pressButton
}
