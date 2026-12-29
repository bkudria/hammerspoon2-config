import { showBroken } from "./overlay"

interface ModuleStart {
  name: string
  microseconds: number
  error?: unknown
}

// A module that goes on starting in the background
interface UnfinishedStart {
  name: string
  finished: Promise<ModuleStart>
}

// Starts each module. One whose start returns a promise is ready, or has failed, once that settles.
// The clock counts nanoseconds. Hammerspoon 2's only moves forward, which the time of day doesn't promise.
export function startModules(
  starts: Record<string, () => void | Promise<void>>,
  clock: () => number = () => hs.timer.absoluteTime(),
): (ModuleStart | UnfinishedStart)[] {
  return Object.entries(starts).map(([name, start]) => {
    const began = clock()
    const ready = (): ModuleStart => ({ name, microseconds: Math.round((clock() - began) / 1000) })
    const failed = (error: unknown): ModuleStart => ({ ...ready(), error })
    try {
      const starting = start()
      return starting ? { name, finished: starting.then(ready, failed) } : ready()
    } catch (error) {
      return failed(error)
    }
  })
}

// What went wrong as the config started: the problems of its keys, then each module that failed
export function startupProblems(keyProblems: string[], starts: ModuleStart[]): string[] {
  return [
    ...keyProblems,
    ...starts
      .filter(({ error }) => error !== undefined)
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

function reportFinished(keyProblems: string[], starts: ModuleStart[], signs: Signs): void {
  for (const { name, microseconds, error } of starts) {
    if (error === undefined) signs.log(`Started ${name} in ${microseconds} µs`)
  }

  const problems = startupProblems(keyProblems, starts)
  for (const problem of problems) signs.error(problem)
  if (problems.length > 0) signs.alarm()
}

// Logs how the start went. A start with problems also opens the console, which lists them, and says so on screen.
// A module that is still starting is reported the same way when it finishes, so that one that hangs holds up no other.
export function reportStartup(
  keyProblems: string[],
  starts: (ModuleStart | UnfinishedStart)[],
  signs: Signs = signsOnMac,
): void {
  const finished: ModuleStart[] = []
  for (const start of starts) {
    if ("finished" in start) {
      signs.log(`Still starting ${start.name}`)
      void start.finished.then((late) => reportFinished([], [late], signs))
    } else {
      finished.push(start)
    }
  }
  reportFinished(keyProblems, finished, signs)
}
