import { iterm } from "./apps/iterm"
import { reportError } from "./report"

// A Claude Code session that iTerm keeps a status for
export interface Session {
  id: string
  name: string
  // What iTerm calls it: working, waiting, done, error or idle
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

interface Means {
  // Gives what `it2 session list --json` prints
  read: () => Promise<string>
  every: (seconds: number, action: () => void) => unknown
  isRepository?: IsRepository
  reportFailure?: (message: string) => void
}

interface Keeper {
  // Null until they are first read, and while they can't be
  current: () => Session[] | null
  // The listener hears of each change, with the sessions that started to need attention in it
  watch: (listener: (started: Session[]) => void) => void
  start: () => void
}

const readEverySeconds = 2

// Keeps up with iTerm's sessions by reading the list again and again. A reading that keeps failing is reported once.
export function createSessions({ read, every, isRepository, reportFailure = reportError }: Means): Keeper {
  let known: Session[] | null = null
  // What a new reading is compared with, so that one that failed in between hides no session
  let lastRead: Session[] | null = null
  let failing = false
  let reading = false
  const listeners: ((started: Session[]) => void)[] = []

  const tell = (started: Session[]): void => {
    for (const listener of listeners) {
      try {
        listener(started)
      } catch (error) {
        reportFailure(`A listener of the sessions failed: ${error}`)
      }
    }
  }

  const take = (found: Session[] | null): void => {
    if (JSON.stringify(found) === JSON.stringify(known)) return
    const started = found ? startedToNeedAttention(lastRead, found) : []
    known = found
    lastRead = found ?? lastRead
    tell(started)
  }

  const readList = async (): Promise<Session[] | null> => {
    try {
      const found = parseSessions(await read(), isRepository)
      failing = false
      return found
    } catch (error) {
      if (!failing) reportFailure(`Could not read iTerm's sessions: ${error}`)
      failing = true
      return null
    }
  }

  // The first reading can take longer than the time between two
  const readUnlessReading = async (): Promise<void> => {
    if (reading) return
    reading = true
    const found = await readList()
    reading = false
    take(found)
  }

  return {
    current: () => known,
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

function statusesOf(found: Session[] | null): string {
  if (!found) return "unknown"
  return found.map(({ status }) => status).join(", ") || "none"
}

export function startSessions(): void {
  let logged: string | null = null
  sessions.watch(() => {
    const statuses = statusesOf(sessions.current())
    if (statuses !== logged) console.info(`Sessions: ${statuses}`)
    logged = statuses
  })
  sessions.start()
}
