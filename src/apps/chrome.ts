import { focusApp } from "../focus"
import type { Buttons } from "../remote"
import { tabArrows } from "../tabs"

export const bundleID = "com.google.Chrome"
export const focus = focusApp(bundleID)
export const arrows = tabArrows

export const buttons: Buttons = {
  playpause: { mods: [], key: "space" },
}
