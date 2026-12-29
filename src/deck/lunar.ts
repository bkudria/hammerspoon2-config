import { createLevel, type Level, type Reading } from "./level"
import { createListener } from "./listener"
import { createQueue } from "./queue"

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

// Lunar mixes up the answers to commands that overlap
const inTurn = createQueue()

async function runLunar(...args: string[]): Promise<string> {
  const { stdout } = await inTurn(() => hs.task.runAsync(lunar, args, { timeout: answerSeconds }))
  return stdout
}

// Each property has one level, which gives its refresh once it is watched
const refreshers: Partial<Record<Property, () => void>> = {}

const refreshLevel = (property: Property): void => refreshers[property]?.()

// What it prints is scaled to each screen's own range, so it only says when to read the values again.
// It starts by printing every value, and a command run before that can be given those lines as its answer.
const listen = createListener({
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
  reader: (onWholeLine) => createOutputReader(onWholeLine, refreshLevel),
  inTurn,
  after: (seconds, action) => hs.timer.doAfter(seconds, action),
  answerSeconds,
  retrySeconds,
  onLost: (reason) => console.error(`Lunar stopped reporting changes: ${reason}`),
})

let listening = false

function lunarLevel(property: Property): Level {
  let retry: HSTimer | null = null

  return createLevel({
    name: property,
    read: async (): Promise<Reading | null> => {
      try {
        const value = average(await runLunar("displays", "--json"), property)
        return value === null ? null : { value }
      } catch (error) {
        // Nothing else would say that Lunar can answer again
        retry?.stop()
        retry = hs.timer.doAfter(retrySeconds, () => refreshLevel(property))
        throw error
      }
    },
    write: async ({ value }) => {
      await runLunar("displays", "all", property, `${Math.round(value)}`)
    },
    observe: (refresh) => {
      refreshers[property] = refresh
      if (listening) return
      listening = true
      listen()
    },
  })
}

export const brightness = lunarLevel("brightness")
export const contrast = lunarLevel("contrast")
