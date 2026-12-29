import type { Arrows } from "./arrows"
import { stroke } from "./keystrokes"

export const tabArrows: Arrows = {
  left: stroke("[", "cmd", "shift"),
  right: stroke("]", "cmd", "shift"),
}
