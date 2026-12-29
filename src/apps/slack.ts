import type { App } from "../app"
import { stroke } from "../keystrokes"

const toggleSidebar = stroke("d", "cmd", "shift")

export const slack = {
  bundleID: "com.tinyspeck.slackmacgap",
  arrows: {
    left: stroke("[", "cmd"),
    right: stroke("]", "cmd"),
    up: stroke(".", "cmd"),
    down: toggleSidebar,
  },
  buttons: {
    tapdown: toggleSidebar,
  },
} satisfies App
