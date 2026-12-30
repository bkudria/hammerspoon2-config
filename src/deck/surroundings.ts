import { appForBundleID } from "../apps"
import type { Surroundings } from "./decklayers"
import { onModeChange, savedMode } from "../mode"
import type { OwnStateKeeper } from "./ownstate"
import { sessions, type Watched } from "../sessions"
import { thoseToBlink } from "./sessiontiles"

const sessionsOf = (watched: Watched): Pick<Surroundings, "sessions" | "sessionsStale"> => ({
  sessions: watched.current(),
  sessionsStale: watched.stale(),
})

export function surroundings(): Surroundings {
  return {
    app: appForBundleID(hs.application.frontmost()?.bundleID ?? null),
    mode: savedMode(),
    ...sessionsOf(sessions),
  }
}

type OnChange = (change: Partial<Surroundings>) => void
type AskedOfState = Pick<OwnStateKeeper, "attend" | "nudge">

// Tells of each change in the sessions, and tells the deck's own state what they ask of it: a blink for those
// that call for one, and a nudge when one comes to call
export function followSessions(watched: Watched, onChange: OnChange, state: AskedOfState): void {
  // Not while they are stale, so that those that come back as they were don't start to blink again
  const attend = (): void => {
    if (!watched.stale()) state.attend(thoseToBlink(watched.current()))
  }

  watched.watch((called) => {
    onChange(sessionsOf(watched))
    attend()
    if (called.length > 0) state.nudge()
  })
  attend()
}

// Tells of each change in them
export function followSurroundings(onChange: OnChange, state: AskedOfState): void {
  hs.application.on("didActivate", (app) => onChange({ app: appForBundleID(app?.bundleID ?? null) }))
  onModeChange((mode) => onChange({ mode }))
  followSessions(sessions, onChange, state)
}
