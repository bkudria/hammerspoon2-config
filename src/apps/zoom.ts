import type { Buttons } from "../remote"

export const bundleID = "us.zoom.xos"

export const buttons: Buttons = {
  back: () => hs.eventtap.keyStroke(["cmd"], "q"),
}

// Global shortcuts in Zoom's settings, so Zoom takes them whichever app is in front
export const buttonsWhileRunning: Buttons = {
  microphone: () => hs.eventtap.keyStroke(["cmd", "shift"], "a"),
  // Starts and stops the video
  screen: () => hs.eventtap.keyStroke(["cmd", "shift"], "v"),
}
