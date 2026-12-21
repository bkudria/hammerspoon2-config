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
}

const apps: App[] = [chrome, emacs, iterm, reeder, slack, zoom]

export function appWith(bundleID: string | null): App | null {
  return apps.find((app) => app.bundleID === bundleID) ?? null
}
