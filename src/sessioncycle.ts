import { focusSession, frontSession } from "./it2"
import { createQueue } from "./queue"
import { byUrgency, type Session, sessions } from "./sessions"

// The session after the one in front: by urgency, then those with no place in that order, as the working ones, and
// then from the start again. Null when there is no other.
export function nextSession(sessions: Session[], front: string | null): Session | null {
  const urgent = byUrgency(sessions)
  const ranked = new Set<Session>(urgent)
  const inOrder = [...urgent, ...sessions.filter((session) => !ranked.has(session))]
  // For a front that is not among them, -1 leads to the first
  const place = inOrder.findIndex(({ id }) => id === front)
  const next = inOrder[(place + 1) % inOrder.length]
  return next && next.id !== front ? next : null
}

interface Means {
  sessions: () => Session[]
  // The ID of the session in front
  front: () => Promise<string>
  jump: (id: string) => Promise<void>
}

// Jumps to the next session. A call waits for the one before it, so that quick presses each go one further.
export function createSessionCycle({ sessions, front, jump }: Means): () => Promise<void> {
  const inTurn = createQueue()
  return () =>
    inTurn(async () => {
      const next = nextSession(sessions(), await front())
      if (next) await jump(next.id)
    })
}

export const showNextSession = createSessionCycle({
  sessions: sessions.current,
  front: frontSession,
  jump: focusSession,
})
