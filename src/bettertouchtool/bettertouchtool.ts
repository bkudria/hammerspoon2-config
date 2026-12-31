import { runAppleScript, runJavaScriptForAutomation } from "../applescript"
import { encodingScript, withConditions } from "./conditions"
import {
  type Exported,
  isExportOf,
  type NamedTrigger,
  namesOf,
  type Preset,
  presetOf,
  presetProblems,
  switchedOffTriggers,
  type Trigger,
  triggersWithoutIcon,
} from "./preset"

const bundleID = "com.hegenberg.BetterTouchTool"
const pollSeconds = 0.05
const exportSeconds = 5

interface Means {
  isRunning: () => boolean
  encodeCondition: (condition: string) => Promise<string>
  importPreset: (json: string) => Promise<void>
  hideIcons: (ids: string[]) => Promise<void>
  switchOn: (triggers: Trigger[]) => Promise<void>
  exportPreset: (name: string) => Promise<void>
  // Null until there is an export to read
  readExport: () => string | null
  wait: (seconds: number) => Promise<void>
  log: (message: string) => void
}

function parsed(json: string | null): { value: unknown } | null {
  if (json === null) return null
  try {
    return { value: JSON.parse(json) }
  } catch {
    return null
  }
}

// What BetterTouchTool holds now. It can answer that it has exported a preset a few milliseconds before the whole file
// is there. An export in an unknown form is an error, as taking it for an empty preset would have the real one replaced.
async function heldPreset(name: string, { exportPreset, readExport, wait }: Means): Promise<Exported> {
  await exportPreset(name)
  for (let waited = 0; waited < exportSeconds; waited += pollSeconds) {
    const found = parsed(readExport())
    if (found) {
      if (isExportOf(name, found.value)) return found.value
      throw new Error(`BetterTouchTool exported the preset ${name} in a form that this config does not know`)
    }
    await wait(pollSeconds)
  }
  throw new Error(`BetterTouchTool did not export the preset ${name}`)
}

async function replacePreset(preset: Preset, { encodeCondition, importPreset, hideIcons }: Means): Promise<void> {
  await importPreset(JSON.stringify(await withConditions(preset, encodeCondition)))
  // An import turns the icon of every trigger on, whatever the preset says
  const iconless = triggersWithoutIcon(preset)
  if (iconless.length > 0) await hideIcons(iconless)
}

// Has BetterTouchTool take the preset in place of the one of that name, unless it holds the same already: an import sets
// up everything in the preset anew. It gives no sign of whether it worked, so the preset is read back.
export async function applyPreset(name: string, triggers: NamedTrigger[], means: Means): Promise<void> {
  const { isRunning, switchOn, log } = means
  const nameOf = namesOf(triggers)
  const preset = presetOf(
    name,
    triggers.map(({ trigger }) => trigger),
  )
  // A script for an app that isn't running would launch it
  if (!isRunning()) {
    log(`BetterTouchTool is not running, so the preset ${name} was not applied`)
    return
  }

  let held = await heldPreset(name, means)
  // An import can hang on a trigger that is off, and leave it off
  const off = switchedOffTriggers(held)
  if (off.length > 0) {
    await switchOn(off)
    held = await heldPreset(name, means)
  }

  if (presetProblems(preset, held, nameOf).length > 0) {
    await replacePreset(preset, means)
    held = await heldPreset(name, means)
  }

  const problems = [
    ...presetProblems(preset, held, nameOf),
    ...switchedOffTriggers(held).map(({ BTTUUID: id }) => `${nameOf(id)} is switched off`),
  ]
  if (problems.length > 0) throw new Error(`BetterTouchTool did not take the preset ${name}: ${problems.join(", ")}`)
}

function tell(...commands: string[]): Promise<unknown> {
  return runAppleScript([`tell application id "${bundleID}"`, ...commands, "end tell"].join("\n"))
}

function updateCommand(id: string, fields: Partial<Trigger> & { BTTEnabled2?: 1 }): string {
  return `update_trigger "${id}" json ${JSON.stringify(JSON.stringify(fields))}`
}

export async function startBetterTouchTool(name: string, triggers: NamedTrigger[]): Promise<void> {
  const directory = hs.fs.tempDirectory()
  const importPath = `${directory}hammerspoon2-config-import.bttpreset`
  const exportPath = `${directory}hammerspoon2-config-export.bttpreset`
  const clear = (path: string): void => {
    if (hs.fs.exists(path)) hs.fs.deletePath(path)
  }

  try {
    await applyPreset(name, triggers, {
      isRunning: () => hs.application.matchingBundleID(bundleID) !== null,
      encodeCondition: async (condition) => `${await runJavaScriptForAutomation(encodingScript(condition))}`,
      importPreset: async (json) => {
        if (!hs.fs.write(importPath, json)) throw new Error(`could not write ${importPath}`)
        await tell(`import_preset "${importPath}"`)
      },
      hideIcons: async (ids) => {
        await tell(...ids.map((id) => updateCommand(id, { BTTEnabled: 0 })))
      },
      switchOn: async (off) => {
        // Without its class and type, a trigger can become one of another kind
        const command = ({ BTTUUID, BTTTriggerClass, BTTTriggerType }: Trigger): string =>
          updateCommand(BTTUUID, { BTTEnabled2: 1, BTTTriggerClass, BTTTriggerType })
        await tell(...off.map(command))
      },
      exportPreset: async (presetName) => {
        // An earlier export would be taken for this one
        clear(exportPath)
        await tell(`export_preset "${presetName}" outputPath "${exportPath}" without compress and includeSettings`)
      },
      readExport: () => (hs.fs.exists(exportPath) ? hs.fs.read(exportPath) : null),
      wait: (seconds) => new Promise((resolve) => void hs.timer.doAfter(seconds, resolve)),
      log: (message) => console.log(message),
    })
  } finally {
    clear(importPath)
    clear(exportPath)
  }
}
