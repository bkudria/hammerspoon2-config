import { type Keystroke, sendKeystroke } from "../keystroke"
import * as chrome from "./chrome"

declare global {
  // What the remote's buttons call, through hs2. A global keeps where this file is out of their commands.
  var remoteButton: (name: string) => void
}

const buttonNames = ["playpause"] as const

export type Button = (typeof buttonNames)[number]

export type Buttons = Partial<Record<Button, Keystroke>>

const apps: { bundleID: string; buttons: Buttons }[] = [chrome]

function isButton(name: string): name is Button {
  return (buttonNames as readonly string[]).includes(name)
}

// The name comes from outside the config, so it can be anything
export function buttonPress(bundleID: string | null, name: string): { keystroke?: Keystroke; error?: string } {
  if (!isButton(name)) return { error: `The remote has no button named ${name}` }

  const keystroke = apps.find((app) => app.bundleID === bundleID)?.buttons[name]
  return keystroke ? { keystroke } : {}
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
    const { keystroke, error } = buttonPress(hs.application.frontmost()?.bundleID ?? null, name)
    if (error) console.error(error)
    if (keystroke) sendKeystroke(keystroke)
  })
}

export function startRemote(): void {
  globalThis.remoteButton = pressButton
}
