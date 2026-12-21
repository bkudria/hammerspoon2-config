import type { App } from "../apps"

const toggleSidebar = () => hs.eventtap.keyStroke(["cmd", "shift"], "d")

export const slack = {
  bundleID: "com.tinyspeck.slackmacgap",
  arrows: {
    left: () => hs.eventtap.keyStroke(["cmd"], "["),
    right: () => hs.eventtap.keyStroke(["cmd"], "]"),
    up: () => hs.eventtap.keyStroke(["cmd"], "."),
    down: toggleSidebar,
  },
  buttons: {
    tapdown: toggleSidebar,
  },
} satisfies App
