import { iterm } from "./apps/iterm"
import { reportError } from "./report"

// A Claude Code session that iTerm keeps a status for
export interface Session {
  id: string
  name: string
  // What iTerm calls it: working, waiting, done, error, idle or background
  status: string
  // The name of the folder of the repository that it runs in, or of its own folder outside one. Empty when not known.
  folder: string
}

type IsRepository = (directory: string) => boolean

function folderName(path: string, isRepository: IsRepository): string {
  const names = path.split("/").filter((name) => name !== "")
  const directories = names.map((_, index) => `/${names.slice(0, index + 1).join("/")}`)
  // With no repository found, -1 names the last folder, which is its own
  const repository = directories.findLastIndex(isRepository)
  return names.at(repository) ?? ""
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

const shells = new Set(["bash", "fish", "sh", "tcsh", "zsh"])

// iTerm leaves the last status in place after the agent has exited, so a shell in front means that there is none.
// A login shell's name can start with a dash.
function hasAgent(status: string, job: string): boolean {
  return status !== "" && !shells.has(job.replace(/^-/, ""))
}

// Takes what `it2 session list --json` prints when it was asked to format the status, the job in front and the folder,
// with a bar between them
export function parseSessions(output: string, isRepository: IsRepository = () => false): Session[] {
  const parsed: unknown = JSON.parse(output)
  if (!Array.isArray(parsed)) throw new Error("unexpected output from it2")

  return parsed.flatMap((entry: unknown) => {
    if (!isListed(entry)) throw new Error("unexpected output from it2")
    const [status = "", job = "", ...path] = entry.formatted.split("|")
    if (!hasAgent(status, job)) return []
    return { id: entry.id, name: entry.name, status, folder: folderName(path.join("|"), isRepository) }
  })
}

// From the most urgent, with whether a session calls when it comes to have the status. A session with any other status,
// as one that is working has, has no place in the order and doesn't call.
const statuses = [
  { status: "error", calls: true },
  { status: "waiting", calls: true },
  { status: "idle", calls: false },
  { status: "done", calls: true },
  { status: "background", calls: false },
] as const

export type Ranked = Session & { status: (typeof statuses)[number]["status"] }

// Each kind in the order it came in
export function byUrgency(sessions: Session[]): Ranked[] {
  return statuses.flatMap(({ status }) => sessions.filter((session): session is Ranked => session.status === status))
}

const calling = new Set<string>(statuses.filter(({ calls }) => calls).map(({ status }) => status))

// The sessions that have come to wait, to be done or to fail since the reading before
export function callers(before: Session[] | null, after: Session[]): Session[] {
  if (!before) return []
  const statusBefore = new Map(before.map(({ id, status }) => [id, status]))
  return after.filter(({ id, status }) => calling.has(status) && statusBefore.get(id) !== status)
}

interface Means {
  // Gives what `it2 session list --json` prints
  read: () => Promise<string>
  every: (seconds: number, action: () => void) => unknown
  isRepository?: IsRepository
  reportFailure?: (message: string) => void
}

interface Keeper {
  // As they were last read: none before the first reading, and none once they were dismissed
  current: () => Session[]
  // Whether the last reading failed, so that they are those of an earlier one
  stale: () => boolean
  // Gives stale sessions up, so that there are none until a reading succeeds
  dismiss: () => void
  // The listener hears of each change, with the sessions that called in it
  watch: (listener: (called: Session[]) => void) => void
  start: () => void
}

// The list of sessions, as the readings have left it
interface SessionList {
  // Null before the first reading
  lastRead: Session[] | null
  stale: boolean
  dismissed: boolean
}

const sessionsOf = ({ lastRead, dismissed }: SessionList): Session[] => (dismissed ? [] : (lastRead ?? []))

// A reading that failed leaves the last list in place, and stale
const afterReading = (list: SessionList, found: Session[] | null): SessionList =>
  found ? { lastRead: found, stale: false, dismissed: false } : { ...list, stale: true }

// Only stale sessions can be dismissed
const afterDismissal = (list: SessionList): SessionList => ({ ...list, dismissed: list.stale })

const toldOf = (list: SessionList): string => JSON.stringify([sessionsOf(list), list.stale])

const readEverySeconds = 2

// Keeps up with iTerm's sessions by reading the list again and again. A reading that keeps failing is reported once.
export function createSessions({ read, every, isRepository, reportFailure = reportError }: Means): Keeper {
  let list: SessionList = { lastRead: null, stale: false, dismissed: false }
  let reading = false
  const listeners: ((called: Session[]) => void)[] = []

  const tell = (called: Session[]): void => {
    for (const listener of listeners) {
      try {
        listener(called)
      } catch (error) {
        reportFailure(`A listener of the sessions failed: ${error}`)
      }
    }
  }

  // Tells of the list as it is now, with the sessions that called, unless the listeners would hear nothing new
  const update = (next: SessionList, called: Session[] = []): void => {
    const changed = toldOf(next) !== toldOf(list)
    list = next
    if (changed) tell(called)
  }

  const readList = async (): Promise<Session[] | null> => {
    try {
      return parseSessions(await read(), isRepository)
    } catch (error) {
      if (!list.stale) reportFailure(`Could not read iTerm's sessions: ${error}`)
      return null
    }
  }

  // The first reading can take longer than the time between two
  const readUnlessReading = async (): Promise<void> => {
    if (reading) return
    reading = true
    const found = await readList()
    reading = false
    // A session calls by the last list that was read, so that a reading that failed in between hides none
    update(afterReading(list, found), found ? callers(list.lastRead, found) : [])
  }

  return {
    current: () => sessionsOf(list),
    stale: () => list.stale,
    dismiss: () => update(afterDismissal(list)),
    watch: (listener) => {
      listeners.push(listener)
    },
    start: () => {
      every(readEverySeconds, () => void readUnlessReading())
      void readUnlessReading()
    },
  }
}

const answerSeconds = 10

// iTerm's command-line tool, which comes inside the app
function it2(): string {
  const app = hs.application.pathForBundleID(iterm.bundleID)
  if (!app) throw new Error("iTerm is not installed")
  return `${app.replace(/\/$/, "")}/Contents/Resources/utilities/it2`
}

async function listFromIterm(): Promise<string> {
  // With iTerm not running there are no sessions
  if (!hs.application.matchingBundleID(iterm.bundleID)) return "[]"

  const { stdout } = await hs.task.runAsync(
    it2(),
    ["session", "list", "--json", "--format", "\\(session.status)|\\(session.jobName)|\\(session.path)"],
    {
      timeout: answerSeconds,
    },
  )
  return stdout
}

// Shows the session's tab, and then brings iTerm forward, which its own tool doesn't
export async function focusSession(id: string): Promise<void> {
  await hs.task.runAsync(it2(), ["session", "focus", id], { timeout: answerSeconds })
  await hs.application.launchOrFocus(iterm.bundleID)
}

export const sessions = createSessions({
  read: listFromIterm,
  every: (seconds, action) => hs.timer.doEvery(seconds, action),
  isRepository: (directory) => hs.fs.exists(`${directory}/.git`),
})

// What it takes to follow the sessions
export type Watched = Pick<Keeper, "current" | "stale" | "watch">

function statusesOf(watched: Watched): string {
  if (watched.stale()) return "unknown"
  const statuses = watched.current().map(({ status }) => status)
  return statuses.join(", ") || "none"
}

// Logs the statuses whenever they are not those that were last logged
export function logStatuses(watched: Watched, log: (message: string) => void): void {
  let logged: string | null = null
  watched.watch(() => {
    const statuses = statusesOf(watched)
    if (statuses !== logged) log(`Sessions: ${statuses}`)
    logged = statuses
  })
}

export function startSessions(): void {
  logStatuses(sessions, (message) => console.info(message))
  sessions.start()
}
