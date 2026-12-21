import type { App } from "../apps"

export const zoom = {
  bundleID: "us.zoom.xos",
  buttons: {
    back: () => hs.eventtap.keyStroke(["cmd"], "q"),
  },
  // Global shortcuts in Zoom's settings, so Zoom takes them whichever app is in front
  buttonsWhileRunning: {
    microphone: () => hs.eventtap.keyStroke(["cmd", "shift"], "a"),
    // Starts and stops the video
    screen: () => hs.eventtap.keyStroke(["cmd", "shift"], "v"),
  },
} satisfies App
