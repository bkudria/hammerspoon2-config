import type { Buttons } from "../remote"

export const bundleID = "us.zoom.xos"

export const buttons: Buttons = {
  back: () => hs.eventtap.keyStroke(["cmd"], "q"),
}
