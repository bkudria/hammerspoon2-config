import { runAppleScript } from "./applescript"
import { showOverlay } from "./overlay"

const modes = {
  normal: { name: "Normal", dimming: 30 },
  media: { name: "Media", dimming: 100 },
}

export type Mode = keyof typeof modes

export function dimmingScript(mode: Mode): string {
  return [
    'tell application "HazeOver"',
    "set enabled to true",
    `set intensity to ${modes[mode].dimming}`,
    "end tell",
  ].join("\n")
}

const setting = "mode"

// Null for anything that names no mode: whatever is saved outlives the version of the config that saved it
export function toMode(value: unknown): Mode | null {
  return typeof value === "string" && Object.hasOwn(modes, value) ? (value as Mode) : null
}

// Null when no mode was ever chosen
export function savedMode(): Mode | null {
  return toMode(hs.userdefaults.get(setting))
}

export function onModeChange(listener: (mode: Mode | null) => void): void {
  hs.userdefaults.on(setting, (value) => listener(toMode(value)))
}

// Saves the mode, which lasts across reloads, and has HazeOver dim the windows behind the active one to suit it
export function chooseMode(mode: Mode): () => Promise<void> {
  return async () => {
    hs.userdefaults.set(setting, mode)
    showOverlay(modes[mode].name)

    await runAppleScript(dimmingScript(mode))
  }
}
