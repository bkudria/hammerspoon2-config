import * as chrome from "./apps/chrome"
import * as emacs from "./apps/emacs"
import * as iterm from "./apps/iterm"
import * as reeder from "./apps/reeder"
import * as slack from "./apps/slack"
import * as zoom from "./apps/zoom"
import type { Arrows } from "./arrows"
import type { Buttons } from "./remote"

export interface App {
  bundleID: string
  arrows?: Arrows
  buttons?: Buttons
  // Taken whenever the app is running, before the app in front
  buttonsWhileRunning?: Buttons
}

export const apps = { chrome, emacs, iterm, reeder, slack, zoom } satisfies Record<string, App>

export function isApp(value: object): value is App {
  return typeof (value as App).bundleID === "string"
}

export function appWith(bundleID: string | null): App | null {
  return Object.values<App>(apps).find((app) => app.bundleID === bundleID) ?? null
}

// What an app does when no more is asked of it than the app itself, as by a Hyper key that holds one
export function defaultAction(app: App): () => Promise<boolean> {
  return () => hs.application.launchOrFocus(app.bundleID)
}
