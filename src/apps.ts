import type { App } from "./app"
import { chrome } from "./apps/chrome"
import { emacs } from "./apps/emacs"
import { iterm } from "./apps/iterm"
import { reeder } from "./apps/reeder"
import { slack } from "./apps/slack"
import { zoom } from "./apps/zoom"
import type { HyperAction } from "./hyper"

export const apps = { chrome, emacs, iterm, reeder, slack, zoom } satisfies Record<string, App>

export function appForBundleID(bundleID: string | null): App | null {
  return Object.values<App>(apps).find((app) => app.bundleID === bundleID) ?? null
}

// Opens the app or brings it forward, or takes its own action when it is in front already
export function openApp(app: App): HyperAction {
  return () => {
    const action = actionWhenFrontmost(app, hs.application.frontmost()?.bundleID ?? null)
    return action ? action() : hs.application.launchOrFocus(app.bundleID)
  }
}

export function actionWhenFrontmost(app: App, frontBundleID: string | null): NonNullable<App["whenFrontmost"]> | null {
  return frontBundleID === app.bundleID ? (app.whenFrontmost ?? null) : null
}
