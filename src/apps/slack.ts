import type { Arrows } from "../arrows"

export const bundleID = "com.tinyspeck.slackmacgap"

export const arrows: Arrows = {
  left: { mods: ["cmd"], key: "[" },
  right: { mods: ["cmd"], key: "]" },
  up: { mods: ["cmd"], key: "." },
  down: { mods: ["cmd", "shift"], key: "d" },
}
