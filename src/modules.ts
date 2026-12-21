import { showOverlay } from "./overlay"

export interface ModuleStart {
  name: string
  ms: number
  error?: unknown
}

export function startModules(starts: Record<string, () => void>, clock: () => number = Date.now): ModuleStart[] {
  return Object.entries(starts).map(([name, start]) => {
    const began = clock()
    try {
      start()
      return { name, ms: clock() - began }
    } catch (error) {
      return { name, ms: clock() - began, error }
    }
  })
}

// What went wrong as the config started: the problems of its keys, then each module that failed
export function startupProblems(keyProblems: string[], starts: ModuleStart[]): string[] {
  return [
    ...keyProblems,
    ...starts
      .filter(({ error }) => error !== undefined)
      .map(({ name, ms, error }) => `${name} failed to start after ${ms} ms: ${error}`),
  ]
}

const startupBroke = "!!!"

// Logs how the start went. A start with problems also opens the console, which lists them, and says so on screen.
export function reportStartup(keyProblems: string[], starts: ModuleStart[]): void {
  for (const { name, ms, error } of starts) {
    if (error === undefined) console.log(`Started ${name} in ${ms} ms`)
  }

  const problems = startupProblems(keyProblems, starts)
  if (problems.length === 0) return

  for (const problem of problems) console.error(problem)
  hs.openConsole()
  showOverlay(startupBroke)
}
