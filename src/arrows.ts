import { appWith } from "./apps"
import { type Keystroke, sendKeystroke } from "./keystroke"

export type Direction = "left" | "right" | "up" | "down"

export type Arrows = Partial<Record<Direction, Keystroke>>

export function arrowKeystroke(bundleID: string | null, direction: Direction): Keystroke | null {
  return appWith(bundleID)?.arrows?.[direction] ?? null
}

export function arrow(direction: Direction): () => void {
  return () => {
    const keystroke = arrowKeystroke(hs.application.frontmost()?.bundleID ?? null, direction)
    if (keystroke) sendKeystroke(keystroke)
  }
}
