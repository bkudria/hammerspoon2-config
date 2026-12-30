import type { App } from "./app"
import { apps, appForBundleID } from "./apps"
import { stroke } from "./keystrokes"

// What another program posts for each press, with the button's name as `button`
export const remoteNotification = "hammerspoon2-config.remote"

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

export type RemoteButton = (typeof buttonNames)[number]

export type Buttons = Partial<Record<RemoteButton, () => void>>

// What a button means in a listed app that gives it no meaning of its own
const defaults: Buttons = {
  back: stroke("escape"),
}

function isButton(name: string): name is RemoteButton {
  return (buttonNames as readonly string[]).includes(name)
}

// A running app that takes the button comes before the app in front.
// The name comes from outside the config, so it can be anything.
export function buttonPress(
  frontBundleID: string | null,
  name: string,
  isRunning: (bundleID: string) => boolean = () => false,
): { press?: () => void; error?: string } {
  if (!isButton(name)) return { error: `The remote has no button named ${name}` }

  const runningApp = Object.values<App>(apps).find((app) => app.buttonsWhileRunning?.[name] && isRunning(app.bundleID))
  const pressWhileRunning = runningApp?.buttonsWhileRunning?.[name]

  const frontApp = appForBundleID(frontBundleID)
  const pressInFront = frontApp ? (frontApp.buttons?.[name] ?? defaults[name]) : undefined

  const press = pressWhileRunning ?? pressInFront
  return press ? { press } : {}
}

function pressButton(name: string): void {
  const { press, error } = buttonPress(
    hs.application.frontmost()?.bundleID ?? null,
    name,
    (bundleID) => hs.application.matchingBundleID(bundleID) !== null,
  )
  if (error) console.error(error)
  press?.()
}

export function startRemote(): void {
  hs.distributednotifications.on(remoteNotification, (_sender, { button }) => pressButton(`${button}`))
}
