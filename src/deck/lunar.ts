import { type After, createDelay, doAfter } from "../delay"
import { createLevel, type Level, type Reading } from "./level"
import { createListener } from "./listener"
import { createQueue } from "../queue"
import { reportError } from "../report"
import { createSharedRead } from "./sharedread"

type Property = "brightness" | "contrast"

const lunar = "/usr/local/bin/lunar"
const retrySeconds = 10
const answerSeconds = 5

// Every screen is set to one value, but Lunar can move each on its own
export function average(displays: string, property: Property): number | null {
  const parsed: unknown = JSON.parse(displays)
  if (typeof parsed !== "object" || parsed === null) throw new Error("unexpected output from Lunar")
  const values = Object.values(parsed)
    .map((display) => display?.[property])
    .filter((value) => typeof value === "number")
  if (values.length === 0) return null
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

export function takeLines(output: string): { lines: string[]; rest: string } {
  const lines = output.split("\n")
  const rest = lines.pop() ?? ""
  return { lines, rest }
}

// Takes in the output of the listener as it comes, which can be cut anywhere
export function createOutputReader(
  onWholeLine: () => void,
  onChange: (property: Property) => void,
): (output: string) => void {
  let rest = ""

  return (output) => {
    const taken = takeLines(rest + output)
    rest = taken.rest
    if (taken.lines.length > 0) onWholeLine()
    for (const property of ["brightness", "contrast"] as const) {
      if (taken.lines.some((line) => line.includes(`"${property}"`))) onChange(property)
    }
  }
}

interface Means {
  // Runs a command of Lunar's, and gives what it prints
  run: (...args: string[]) => Promise<string>
  // Runs the listener, which prints a line for each change
  start: Parameters<typeof createListener>[0]["start"]
  after?: After
  reportFailure?: (message: string) => void
}

export function createLunar({
  run,
  start,
  after = doAfter,
  reportFailure = reportError,
}: Means): Record<Property, Level> {
  // Lunar mixes up the answers to commands that overlap
  const inTurn = createQueue()
  const displays = createSharedRead<Property, string>(inTurn, () => run("displays", "--json"))

  // Each property has one level, which gives its refresh once it is watched
  const refreshers: Partial<Record<Property, () => void>> = {}
  const refreshLevel = (property: Property): void => {
    if (!displays.isWaiting(property)) refreshers[property]?.()
  }

  // What it prints is scaled to each screen's own range, so it only says when to read the values again.
  // It starts by printing every value, and a command run before that can be given those lines as its answer.
  const listen = createListener({
    start,
    reader: (onWholeLine) => createOutputReader(onWholeLine, refreshLevel),
    inTurn,
    after,
    answerSeconds,
    retrySeconds,
    onLost: (reason) => reportFailure(`Lunar stopped reporting changes: ${reason}`),
  })
  let listening = false

  const lunarLevel = (property: Property): Level => {
    const retry = createDelay(after)

    return createLevel({
      name: property,
      read: async (): Promise<Reading | null> => {
        try {
          const value = average(await displays.read(property), property)
          retry.cancel()
          return value === null ? null : { value }
        } catch (error) {
          // Nothing else would say that Lunar can answer again
          retry.start(retrySeconds, () => refreshLevel(property))
          throw error
        }
      },
      write: async ({ value }) => {
        await inTurn(() => run("displays", "all", property, `${Math.round(value)}`))
      },
      observe: (refresh) => {
        refreshers[property] = refresh
        if (listening) return
        listening = true
        listen()
      },
      reportFailure,
    })
  }

  return { brightness: lunarLevel("brightness"), contrast: lunarLevel("contrast") }
}

export const { brightness, contrast } = createLunar({
  run: async (...args) => (await hs.task.runAsync(lunar, args, { timeout: answerSeconds })).stdout,
  start: (onOutput, onExit) => {
    const onTermination = (exitCode: number, exitReason: string, error?: string): void =>
      onExit(error ?? `${exitReason} ${exitCode}`)
    const task = hs.task.create(lunar, ["listen", "--json"], onTermination, null, (stream, data) => {
      if (stream === "stdout") onOutput(data)
    })
    task.start()
    // The command is a script, and stopping it alone would leave the program that it runs
    return { stop: () => task.terminateProcessGroup() }
  },
})
