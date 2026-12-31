import type { App } from "../app"
import { itermBundleID } from "../it2"
import { showNextSession } from "../sessioncycle"
import { tabArrows } from "../tabs"

export const iterm = {
  bundleID: itermBundleID,
  arrows: tabArrows,
  whenFrontmost: showNextSession,
} satisfies App
