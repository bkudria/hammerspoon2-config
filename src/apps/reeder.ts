import type { App } from "../apps"

export const reeder = {
  bundleID: "com.reederapp.5.macOS",
  buttons: {
    tapup: () => hs.eventtap.keyStroke([], "k"),
    tapdown: () => hs.eventtap.keyStroke([], "j"),
    tapleft: () => hs.eventtap.keyStroke([], "space"),
    tapright: () => hs.eventtap.keyStroke([], "b"),
    back: () => hs.eventtap.keyStroke([], "r"),
    screen: () => hs.eventtap.keyStroke([], "r"),
  },
} satisfies App
