import { focusApp } from "./focus"
import { tabArrows } from "./tabs"

export const bundleID = "com.google.Chrome"
export const focus = focusApp(bundleID)
export const arrows = tabArrows
