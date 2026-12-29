// A Claude Code session that iTerm keeps a status for
interface Session {
  id: string
  name: string
  // What iTerm calls it: working, waiting, done, error or idle
  status: string
}

interface Listed {
  id: string
  name: string
  formatted: string
}

function isListed(entry: unknown): entry is Listed {
  if (typeof entry !== "object" || entry === null) return false
  const { id, name, formatted } = entry as Record<string, unknown>
  return typeof id === "string" && typeof name === "string" && typeof formatted === "string"
}

// Takes what `it2 session list --json` prints when the status is what it was asked to format.
// A session with no agent in it has an empty status.
export function parseSessions(output: string): Session[] {
  const parsed: unknown = JSON.parse(output)
  if (!Array.isArray(parsed)) throw new Error("unexpected output from it2")

  return parsed.flatMap((entry: unknown) => {
    if (!isListed(entry)) throw new Error("unexpected output from it2")
    return entry.formatted === "" ? [] : [{ id: entry.id, name: entry.name, status: entry.formatted }]
  })
}

const attention = new Set(["waiting", "done", "error"])

export function needsAttention(status: string): boolean {
  return attention.has(status)
}

// Those that need attention first, and each kind in the order it came in
export function byUrgency(sessions: Session[]): Session[] {
  const needing = ({ status }: Session): boolean => needsAttention(status)
  return [...sessions.filter(needing), ...sessions.filter((session) => !needing(session))]
}

// The sessions that need attention and didn't in the reading before, or weren't in it
export function startedToNeedAttention(before: Session[] | null, after: Session[]): Session[] {
  if (!before) return []
  const needed = new Set(before.filter(({ status }) => needsAttention(status)).map(({ id }) => id))
  return after.filter(({ id, status }) => needsAttention(status) && !needed.has(id))
}
