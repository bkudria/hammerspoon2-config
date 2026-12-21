import type { Buttons, ButtonsWhileRunning } from "../remote"

export const bundleID = "us.zoom.xos"

export const buttons: Buttons = {
  back: () => hs.eventtap.keyStroke(["cmd"], "q"),
}

export const buttonsWhileRunning: ButtonsWhileRunning = {
  microphone: (zoom) => hs.eventtap.keyStroke(["cmd", "shift"], "a", zoom),
  // Starts and stops the video
  screen: (zoom) => hs.eventtap.keyStroke(["cmd", "shift"], "v", zoom),
}
