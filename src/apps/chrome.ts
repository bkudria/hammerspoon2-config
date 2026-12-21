import type { Buttons } from "../remote"
import { tabArrows } from "../tabs"

export const bundleID = "com.google.Chrome"
export const arrows = tabArrows

export const buttons: Buttons = {
  playpause: () => hs.eventtap.keyStroke([], "space"),
  // SurfingKeys, an extension, turns the text into a scroll up
  tapup: () => hs.eventtap.keyStrokes("!rUp"),
}
