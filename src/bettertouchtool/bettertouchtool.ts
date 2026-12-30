import { runAppleScript, runJavaScriptForAutomation } from "../applescript"
import { encodingScript, withConditions } from "./conditions"
import { type Preset, presetOf, presetProblems, type Trigger, triggersWithoutIcon } from "./preset"

const bundleID = "com.hegenberg.BetterTouchTool"
const pollSeconds = 0.05
const exportSeconds = 5

interface Means {
  isRunning: () => boolean
  encodeCondition: (condition: string) => Promise<string>
  importPreset: (json: string) => Promise<void>
  hideIcons: (ids: string[]) => Promise<void>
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
// is there. For a preset that it doesn't have, the export holds no triggers.
async function heldPreset(name: string, { exportPreset, readExport, wait }: Means): Promise<unknown> {
  await exportPreset(name)
  for (let waited = 0; waited < exportSeconds; waited += pollSeconds) {
    const found = parsed(readExport())
    if (found) return found.value
    await wait(pollSeconds)
  }
  throw new Error(`BetterTouchTool did not export the preset ${name}`)
}

// Has BetterTouchTool take the preset in place of the one of that name, unless it holds the same already: an import sets
// up everything in the preset anew. It gives no sign of whether it worked, so the preset is read back.
export async function applyPreset(preset: Preset, means: Means): Promise<void> {
  const { isRunning, encodeCondition, importPreset, hideIcons, log } = means
  const name = preset.BTTPresetName
  // A script for an app that isn't running would launch it
  if (!isRunning()) {
    log(`BetterTouchTool is not running, so the preset ${name} was not applied`)
    return
  }

  if (presetProblems(preset, await heldPreset(name, means)).length === 0) return

  await importPreset(JSON.stringify(await withConditions(preset, encodeCondition)))
  // An import turns the icon of every trigger on, whatever the preset says
  const iconless = triggersWithoutIcon(preset)
  if (iconless.length > 0) await hideIcons(iconless)
  const problems = presetProblems(preset, await heldPreset(name, means))
  if (problems.length > 0) throw new Error(`BetterTouchTool did not take the preset ${name}: ${problems.join(", ")}`)
}

function tell(...commands: string[]): Promise<unknown> {
  return runAppleScript([`tell application id "${bundleID}"`, ...commands, "end tell"].join("\n"))
}

export async function startBetterTouchTool(name: string, triggers: Trigger[]): Promise<void> {
  const directory = hs.fs.tempDirectory()
  const importPath = `${directory}hammerspoon2-config-import.bttpreset`
  const exportPath = `${directory}hammerspoon2-config-export.bttpreset`
  const clear = (path: string): void => {
    if (hs.fs.exists(path)) hs.fs.deletePath(path)
  }

  try {
    await applyPreset(presetOf(name, triggers), {
      isRunning: () => hs.application.matchingBundleID(bundleID) !== null,
      encodeCondition: async (condition) => `${await runJavaScriptForAutomation(encodingScript(condition))}`,
      importPreset: async (json) => {
        if (!hs.fs.write(importPath, json)) throw new Error(`could not write ${importPath}`)
        await tell(`import_preset "${importPath}"`)
      },
      hideIcons: async (ids) => {
        const json = JSON.stringify(JSON.stringify({ BTTEnabled: 0 }))
        await tell(...ids.map((id) => `update_trigger "${id}" json ${json}`))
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
