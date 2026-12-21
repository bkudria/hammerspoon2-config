import { type Keystroke, sendKeystroke } from "../keystroke"
import * as chrome from "./chrome"
import * as iterm from "./iterm"
import * as notion from "./notion"
import * as slack from "./slack"

export type Direction = "left" | "right" | "up" | "down"

export type Arrows = Partial<Record<Direction, Keystroke>>

const apps: { bundleID: string; arrows: Arrows }[] = [chrome, iterm, notion, slack]

export function arrowKeystroke(bundleID: string | null, direction: Direction): Keystroke | null {
  return apps.find((app) => app.bundleID === bundleID)?.arrows[direction] ?? null
}

export function arrow(direction: Direction): () => void {
  return () => {
    const keystroke = arrowKeystroke(hs.application.frontmost()?.bundleID ?? null, direction)
    if (keystroke) sendKeystroke(keystroke)
  }
}
