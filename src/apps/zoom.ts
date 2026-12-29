import type { App } from "../app"
import { stroke } from "../keystrokes"

export const zoom = {
  bundleID: "us.zoom.xos",
  buttons: {
    back: stroke("q", "cmd"),
  },
  // Global shortcuts in Zoom's settings, so Zoom takes them whichever app is in front
  buttonsWhileRunning: {
    microphone: stroke("a", "cmd", "shift"),
    // Starts and stops the video
    screen: stroke("v", "cmd", "shift"),
  },
} satisfies App
