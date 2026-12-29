import { showBroken } from "./overlay"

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

// What went wrong as the config started: the problems of its keys, then each module that failed
export function startupProblems(keyProblems: string[], starts: Finished[]): string[] {
  return [
    ...keyProblems,
    ...starts
      .filter((start) => start.status === "failed")
      .map(({ name, microseconds, error }) => `${name} failed to start after ${microseconds} µs: ${error}`),
  ]
}

interface Signs {
  log(message: string): void
  error(message: string): void
  alarm(): void
}

const signsOnMac: Signs = {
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

// Logs how the start went. A start with problems also opens the console, which lists them, and says so on screen.
// A module that is still starting is reported the same way when it finishes, so that one that hangs holds up no other.
export function reportStartup(keyProblems: string[], starts: (Finished | Starting)[], signs: Signs = signsOnMac): void {
  const finished: Finished[] = []
  for (const start of starts) {
    if (start.status === "starting") {
      signs.log(`Still starting ${start.name}`)
      void start.finished.then((late) => reportFinished([], [late], signs))
    } else {
      finished.push(start)
    }
  }
  reportFinished(keyProblems, finished, signs)
}
