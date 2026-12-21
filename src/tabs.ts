import type { Arrows } from "./arrows"

export const tabArrows: Arrows = {
  left: () => hs.eventtap.keyStroke(["cmd", "shift"], "["),
  right: () => hs.eventtap.keyStroke(["cmd", "shift"], "]"),
}
