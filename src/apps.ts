import * as chrome from "./apps/chrome"
import * as emacs from "./apps/emacs"
import * as iterm from "./apps/iterm"
import * as reeder from "./apps/reeder"
import * as slack from "./apps/slack"
import * as zoom from "./apps/zoom"
import type { Arrows } from "./arrows"
import type { Buttons } from "./remote"

// What an app's own file says about it. It can't export `name` or `length`: an app is a function, which owns both.
interface AppFile {
  bundleID: string
  arrows?: Arrows
  buttons?: Buttons
}

// Calling an app is what its own Hyper key does
export type App = AppFile & (() => Promise<boolean>)

function app(file: AppFile): App {
  return Object.assign(() => hs.application.launchOrFocus(file.bundleID), file)
}

export const apps = {
  chrome: app(chrome),
  emacs: app(emacs),
  iterm: app(iterm),
  reeder: app(reeder),
  slack: app(slack),
  zoom: app(zoom),
}

export function appWith(bundleID: string | null): App | null {
  return Object.values(apps).find((app) => app.bundleID === bundleID) ?? null
}
