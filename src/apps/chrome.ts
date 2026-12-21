import type { Buttons } from "../remote"
import { tabArrows } from "../tabs"

export const bundleID = "com.google.Chrome"
export const arrows = tabArrows

// The texts typed are commands of SurfingKeys, an extension
export const buttons: Buttons = {
  playpause: () => hs.eventtap.keyStroke([], "space"),
  tapup: () => hs.eventtap.keyStrokes("!rUp"),
  tapdown: () => hs.eventtap.keyStrokes("!rDown"),
  // Scrolls a page down
  tapleft: () => hs.eventtap.keyStrokes("!rLeft"),
  // Closes the tab, or on Imgur goes to the next item
  tapright: () => hs.eventtap.keyStrokes("!rRight"),
  // Reopens the tab closed last
  back: () => hs.eventtap.keyStroke(["cmd", "shift"], "t"),
  // Removes what sticks to the page as it scrolls
  mute: () => hs.eventtap.keyStrokes("__"),
  // Zoom the page in and out
  plus: () => hs.eventtap.keyStrokes("zi"),
  minus: () => hs.eventtap.keyStrokes("zo"),
  // Reloads the page without its cache
  screen: () => hs.eventtap.keyStroke(["cmd", "shift"], "r"),
}
