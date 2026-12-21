import type { Buttons } from "../remote"

export const bundleID = "com.reederapp.5.macOS"

export const buttons: Buttons = {
  tapup: () => hs.eventtap.keyStroke([], "k"),
  tapdown: () => hs.eventtap.keyStroke([], "j"),
  tapleft: () => hs.eventtap.keyStroke([], "space"),
  tapright: () => hs.eventtap.keyStroke([], "b"),
  back: () => hs.eventtap.keyStroke([], "r"),
  screen: () => hs.eventtap.keyStroke([], "r"),
}
