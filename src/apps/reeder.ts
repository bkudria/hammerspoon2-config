import type { App } from "../app"
import { stroke } from "../keystrokes"

export const reeder = {
  bundleID: "com.reederapp.5.macOS",
  buttons: {
    tapup: stroke("k"),
    tapdown: stroke("j"),
    tapleft: stroke("space"),
    tapright: stroke("b"),
    back: stroke("r"),
    screen: stroke("r"),
  },
} satisfies App
