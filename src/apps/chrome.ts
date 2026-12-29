import type { App } from "../app"
import { tabArrows } from "../tabs"

export const chrome = {
  bundleID: "com.google.Chrome",
  arrows: tabArrows,
  // macOS's own shortcut for an app's next window
  whenFrontmost: () => hs.eventtap.keyStroke(["cmd"], "`"),
  // The texts typed are commands of SurfingKeys, an extension
  buttons: {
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
  },
} satisfies App
