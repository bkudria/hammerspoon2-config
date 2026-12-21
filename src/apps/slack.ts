import type { Arrows } from "../arrows"
import type { Buttons } from "../remote"

export const bundleID = "com.tinyspeck.slackmacgap"

const toggleSidebar = () => hs.eventtap.keyStroke(["cmd", "shift"], "d")

export const arrows: Arrows = {
  left: () => hs.eventtap.keyStroke(["cmd"], "["),
  right: () => hs.eventtap.keyStroke(["cmd"], "]"),
  up: () => hs.eventtap.keyStroke(["cmd"], "."),
  down: toggleSidebar,
}

export const buttons: Buttons = {
  tapdown: toggleSidebar,
}
