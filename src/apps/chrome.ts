import type { Buttons } from "../remote"
import { tabArrows } from "../tabs"

export const bundleID = "com.google.Chrome"
export const arrows = tabArrows

export const buttons: Buttons = {
  playpause: () => hs.eventtap.keyStroke([], "space"),
  // SurfingKeys, an extension, gives each text that is typed its meaning
  tapup: () => hs.eventtap.keyStrokes("!rUp"),
  tapdown: () => hs.eventtap.keyStrokes("!rDown"),
  // Scrolls a page down
  tapleft: () => hs.eventtap.keyStrokes("!rLeft"),
  // Closes the tab, or on Imgur goes to the next item
  tapright: () => hs.eventtap.keyStrokes("!rRight"),
  // Removes what sticks to the page as it scrolls
  mute: () => hs.eventtap.keyStrokes("__"),
  // Zoom in and out
  plus: () => hs.eventtap.keyStrokes("zi"),
  minus: () => hs.eventtap.keyStrokes("zo"),
}
