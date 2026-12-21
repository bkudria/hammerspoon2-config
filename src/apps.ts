import { chrome } from "./apps/chrome"
import { emacs } from "./apps/emacs"
import { iterm } from "./apps/iterm"
import { reeder } from "./apps/reeder"
import { slack } from "./apps/slack"
import { zoom } from "./apps/zoom"
import type { Arrows } from "./arrows"
import type { HyperAction } from "./hyper"
import type { Buttons } from "./remote"

export interface App {
  bundleID: string
  arrows?: Arrows
  buttons?: Buttons
  // Taken whenever the app is running, before the app in front
  buttonsWhileRunning?: Buttons
  // What the app's own key does while the app is in front
  whenFrontmost?: () => void
}

export const apps = { chrome, emacs, iterm, reeder, slack, zoom } satisfies Record<string, App>

export function isApp(value: object): value is App {
  return typeof (value as App).bundleID === "string"
}

export function appForBundleID(bundleID: string | null): App | null {
  return Object.values<App>(apps).find((app) => app.bundleID === bundleID) ?? null
}

// What an app does when no more is asked of it than the app itself, as by a Hyper key that holds one
export function defaultAction(app: App): HyperAction {
  return () => {
    const action = actionWhenFrontmost(app, hs.application.frontmost()?.bundleID ?? null)
    return action ? action() : hs.application.launchOrFocus(app.bundleID)
  }
}

export function actionWhenFrontmost(app: App, frontBundleID: string | null): (() => void) | null {
  return frontBundleID === app.bundleID ? (app.whenFrontmost ?? null) : null
}
