import { appForBundleID } from "../apps"
import type { Surroundings } from "./decklayers"
import { onModeChange, savedMode } from "../mode"
import type { OwnStateKeeper } from "./ownstate"
import { needsAttention, sessions } from "../sessions"

export function surroundings(): Surroundings {
  return {
    app: appForBundleID(hs.application.frontmost()?.bundleID ?? null),
    mode: savedMode(),
    sessions: sessions.current(),
  }
}

// Tells of each change in them, and tells the deck's own state what the sessions ask of it
export function followSurroundings(
  onChange: (change: Partial<Surroundings>) => void,
  state: Pick<OwnStateKeeper, "attend" | "nudge">,
): void {
  const attend = (): void => state.attend(sessions.current()?.some(({ status }) => needsAttention(status)) ?? false)

  hs.application.on("didActivate", (app) => onChange({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => onChange({ mode }))
  sessions.watch((started) => {
    attend()
    if (started.length > 0) state.nudge()
    onChange({ sessions: sessions.current() })
  })
  attend()
}
