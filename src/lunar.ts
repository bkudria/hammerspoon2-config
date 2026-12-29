import { createLevel, type Level, type Reading } from "./level"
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

const refreshers: Record<Property, (() => void)[]> = { brightness: [], contrast: [] }

function refreshAll(property: Property): void {
  for (const refresh of refreshers[property]) refresh()
}

// What it prints is scaled to each screen's own range, so it only says when to read the values again.
// It starts by printing every value, and a command run before that can be given those lines as its answer.
function listen(): void {
  void inTurn(
    () =>
      new Promise<void>((started) => {
        let printed = false
        const read = createOutputReader(() => {
          printed = true
          started()
        }, refreshAll)

        const onOutput = (stream: string, data: string): void => {
          if (stream === "stdout") read(data)
        }

        const onTermination = (exitCode: number, exitReason: string, error?: string): void => {
          started()
          // Once for each time Lunar goes away, and not for each try while it is gone
          if (printed) console.error(`Lunar stopped reporting changes: ${error ?? `${exitReason} ${exitCode}`}`)
          hs.timer.doAfter(retrySeconds, listen)
        }

        hs.task.create(lunar, ["listen", "--json"], onTermination, null, onOutput).start()
        hs.timer.doAfter(answerSeconds, () => started())
      }),
  )
}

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
        retry = hs.timer.doAfter(retrySeconds, () => refreshAll(property))
        throw error
      }
    },
    write: async ({ value }) => {
      await runLunar("displays", "all", property, `${Math.round(value)}`)
    },
    observe: (refresh) => {
      refreshers[property].push(refresh)
      if (listening) return
      listening = true
      listen()
    },
  })
}

export const brightness = lunarLevel("brightness")
export const contrast = lunarLevel("contrast")
