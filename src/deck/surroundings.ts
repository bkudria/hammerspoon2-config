import { appForBundleID } from "../apps"
import type { Surroundings } from "./decklayers"
import { onModeChange, savedMode } from "../mode"

export function surroundings(): Surroundings {
  return { app: appForBundleID(hs.application.frontmost()?.bundleID ?? null), mode: savedMode() }
}

export function followSurroundings(onChange: (change: Partial<Surroundings>) => void): void {
  hs.application.on("didActivate", (app) => onChange({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => onChange({ mode }))
}
