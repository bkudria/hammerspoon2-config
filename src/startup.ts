import { showBroken } from "./overlay"

// How far the config has come. One that is still loading has no report yet.
type StartupReport =
  | { status: "starting"; modules: string[] }
  // Every module has started or failed to. The problems count the keys and modules that failed.
  | { status: "started"; problems: number }
  // The config threw as it loaded, which init.js reports
  | { status: "failed" }

declare global {
  // What scripts/reload.js reads through hs2. A global also holds the report of a config whose files won't load.
  var startupReport: StartupReport | undefined
}

interface Started {
  status: "started"
  name: string
  microseconds: number
}

interface Failed {
  status: "failed"
  name: string
  microseconds: number
  // Whatever was thrown, which can be undefined
  error: unknown
}

type Finished = Started | Failed

// A module that goes on starting in the background
interface Starting {
  status: "starting"
  name: string
  finished: Promise<Finished>
}

// Starts each module. One whose start returns a promise is ready, or has failed, once that settles.
// The clock counts nanoseconds. Hammerspoon 2's only moves forward, which the time of day doesn't promise.
export function startModules(
  starts: Record<string, () => void | Promise<void>>,
  clock: () => number = () => hs.timer.absoluteTime(),
): (Finished | Starting)[] {
  return Object.entries(starts).map(([name, start]) => {
    const began = clock()
    const microseconds = (): number => Math.round((clock() - began) / 1000)
    const started = (): Started => ({ status: "started", name, microseconds: microseconds() })
    const failed = (error: unknown): Failed => ({ status: "failed", name, microseconds: microseconds(), error })
    try {
      const starting = start()
      if (!(starting instanceof Promise)) return started()
      return { status: "starting", name, finished: starting.then(started, failed) }
    } catch (error) {
      return failed(error)
    }
  })
}

// What was thrown, followed by its stack trace if it has one. In Hammerspoon 2 the trace doesn't repeat the message.
function withStack(error: unknown): string {
  const stack = error instanceof Error ? error.stack : undefined
  return stack ? `${error}\n${stack}` : `${error}`
}

// What went wrong as the config started: the problems of its keys, then each module that failed
export function startupProblems(keyProblems: string[], starts: Finished[]): string[] {
  return [
    ...keyProblems,
    ...starts
      .filter((start) => start.status === "failed")
      .map(({ name, microseconds, error }) => `${name} failed to start after ${microseconds} µs: ${withStack(error)}`),
  ]
}

interface Signs {
  publish(report: StartupReport): void
  log(message: string): void
  error(message: string): void
  alarm(): void
}

const signsOnMac: Signs = {
  publish: (report) => {
    globalThis.startupReport = report
  },
  log: (message) => console.log(message),
  error: (message) => console.error(message),
  alarm: () => {
    hs.openConsole()
    showBroken()
  },
}

function reportFinished(keyProblems: string[], starts: Finished[], signs: Signs): void {
  for (const { status, name, microseconds } of starts) {
    if (status === "started") signs.log(`Started ${name} in ${microseconds} µs`)
  }

  const problems = startupProblems(keyProblems, starts)
  for (const problem of problems) signs.error(problem)
  if (problems.length > 0) signs.alarm()
}

// Logs how the start went, and publishes how far it has come. A start with problems also opens the console, which lists
// them, and says so on screen. A module that is still starting is reported the same way when it finishes, so that one
// that hangs holds up no other.
export function reportStartup(keyProblems: string[], starts: (Finished | Starting)[], signs: Signs = signsOnMac): void {
  const finished = starts.filter((start) => start.status !== "starting")
  const starting = starts.filter((start) => start.status === "starting")

  const unfinished = new Set(starting.map(({ name }) => name))
  let problems = startupProblems(keyProblems, finished).length
  const publish = (): void =>
    signs.publish(
      unfinished.size > 0 ? { status: "starting", modules: [...unfinished] } : { status: "started", problems },
    )

  for (const start of starting) {
    signs.log(`Still starting ${start.name}`)
    void start.finished.then((late) => {
      unfinished.delete(late.name)
      problems += startupProblems([], [late]).length
      publish()
      reportFinished([], [late], signs)
    })
  }
  publish()
  reportFinished(keyProblems, finished, signs)
}
