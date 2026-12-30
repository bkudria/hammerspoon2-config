import { type Clip, isPrivate, type Rich, type SourceApp } from "./clips"
import { createPaste, createPastedOrigin } from "./paste"
import { countAfterWrite } from "./writes"

interface Clipboard {
  // Goes up with each change
  changeCount: () => number
  types: () => string[]
  readText: () => string | null
  readRich: () => Rich | undefined
  // False when the clip could not be put on the clipboard
  write: (clip: Clip, rich: Rich | null) => boolean
}

interface Means {
  clipboard: Clipboard
  appInFront: () => SourceApp | undefined
  now: () => number
  record: (clip: Clip, rich?: Rich) => void
  // How a paste is sent, once the clip is on the clipboard
  paste: Omit<Parameters<typeof createPaste>[0], "changeCount">
}

export interface Copies {
  // Takes in a change to the clipboard, and records what was copied unless it is private
  changed: (changeCount: number) => void
  // Puts a clip on the clipboard, and pastes it after the delay
  paste: (clip: Clip, rich: Rich | null) => void
  cancelPaste: () => void
}

// What passes between the clipboard and its history, both ways. Another app can change the clipboard at any point.
export function createCopies({ clipboard, appInFront, now, record, paste }: Means): Copies {
  const pastedOrigin = createPastedOrigin()
  const pending = createPaste({ ...paste, changeCount: clipboard.changeCount })

  return {
    changed: (changeCount) => {
      const origin = pastedOrigin.take(changeCount)
      if (isPrivate(clipboard.types())) return
      const text = clipboard.readText()
      if (!text) return
      // A pasted clip still comes from where it was first copied, with the formatting it had there
      const rich = origin ? undefined : clipboard.readRich()
      // Something else was copied since the types were read, and may be private. It gets an event of its own.
      if (clipboard.changeCount() !== changeCount) return

      record({ text, at: now(), ...(origin ?? { app: appInFront() }) }, rich)
    },

    paste: (clip, rich) => {
      const pasted = countAfterWrite(clipboard.changeCount())
      if (!clipboard.write(clip, rich)) throw new Error("The clip could not be put on the clipboard")
      pastedOrigin.keep(clip, pasted)
      pending.start(pasted)
    },

    cancelPaste: pending.cancel,
  }
}
