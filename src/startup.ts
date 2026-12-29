import { showBroken } from "./overlay"

export interface ModuleStart {
  name: string
  microseconds: number
  error?: unknown
}

// The clock counts nanoseconds. Hammerspoon 2's only moves forward, which the time of day doesn't promise.
export function startModules(
  starts: Record<string, () => void>,
  clock: () => number = () => hs.timer.absoluteTime(),
): ModuleStart[] {
  return Object.entries(starts).map(([name, start]) => {
    const began = clock()
    const elapsed = (): number => Math.round((clock() - began) / 1000)
    try {
      start()
      return { name, microseconds: elapsed() }
    } catch (error) {
      return { name, microseconds: elapsed(), error }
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

// Logs how the start went. A start with problems also opens the console, which lists them, and says so on screen.
export function reportStartup(keyProblems: string[], starts: ModuleStart[]): void {
  for (const { name, microseconds, error } of starts) {
    if (error === undefined) console.log(`Started ${name} in ${microseconds} µs`)
  }

  const problems = startupProblems(keyProblems, starts)
  if (problems.length === 0) return

  for (const problem of problems) console.error(problem)
  hs.openConsole()
  showBroken()
}
