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

export function logModuleStarts(report: ModuleStart[]): void {
  for (const { name, ms, error } of report) {
    if (error === undefined) console.log(`Started ${name} in ${ms} ms`)
    else console.error(`${name} failed to start after ${ms} ms: ${error}`)
  }
}
