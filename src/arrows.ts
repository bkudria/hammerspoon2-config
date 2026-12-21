import { appWith } from "./apps"

export type Direction = "left" | "right" | "up" | "down"

export type Arrows = Partial<Record<Direction, () => void>>

export function arrowPress(bundleID: string | null, direction: Direction): (() => void) | null {
  return appWith(bundleID)?.arrows?.[direction] ?? null
}

export function arrow(direction: Direction): () => void {
  return () => arrowPress(hs.application.frontmost()?.bundleID ?? null, direction)?.()
}
