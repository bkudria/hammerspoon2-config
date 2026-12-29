import type { App } from "../app"
import { tabArrows } from "../tabs"
import { stroke, typeText } from "../keystrokes"

export const chrome = {
  bundleID: "com.google.Chrome",
  arrows: tabArrows,
  // macOS's own shortcut for an app's next window
  whenFrontmost: stroke("`", "cmd"),
  // The texts typed are commands of SurfingKeys, an extension
  buttons: {
    playpause: stroke("space"),
    tapup: typeText("!rUp"),
    tapdown: typeText("!rDown"),
    // Scrolls a page down
    tapleft: typeText("!rLeft"),
    // Closes the tab, or on Imgur goes to the next item
    tapright: typeText("!rRight"),
    // Reopens the tab closed last
    back: stroke("t", "cmd", "shift"),
    // Removes what sticks to the page as it scrolls
    mute: typeText("__"),
    // Zoom the page in and out
    plus: typeText("zi"),
    minus: typeText("zo"),
    // Reloads the page without its cache
    screen: stroke("r", "cmd", "shift"),
  },
} satisfies App
