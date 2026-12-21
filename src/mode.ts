import { showOverlay } from "./overlay"

const modes = {
  normal: { name: "Normal", dimming: 30 },
  media: { name: "Media", dimming: 100 },
}

export type Mode = keyof typeof modes

export function dimmingScript(mode: Mode): string {
  return ['tell application "HazeOver"', "set enabled to true", `set intensity to ${modes[mode].dimming}`, "end tell"].join(
    "\n",
  )
}

// Saves the mode, which lasts across reloads, and has HazeOver dim the windows behind the active one to suit it
export function chooseMode(mode: Mode): () => Promise<void> {
  return async () => {
    hs.userdefaults.set("mode", mode)
    showOverlay(modes[mode].name)

    const { success, raw } = await hs.osascript.applescript(dimmingScript(mode))
    if (!success) throw new Error(raw)
  }
}
