import type { Arrows } from "../arrows"

export const bundleID = "com.tinyspeck.slackmacgap"

export const arrows: Arrows = {
  left: () => hs.eventtap.keyStroke(["cmd"], "["),
  right: () => hs.eventtap.keyStroke(["cmd"], "]"),
  up: () => hs.eventtap.keyStroke(["cmd"], "."),
  down: () => hs.eventtap.keyStroke(["cmd", "shift"], "d"),
}
