import { type After, createDelay } from "../delay"
import type { Clip } from "./clips"

interface Paste {
  // Pastes after the delay what the change with this count put on the clipboard, in place of a paste that still waits
  start: (chosen: number) => void
  cancel: () => void
}

interface Means {
  seconds: number
  after?: After
  // Goes up with each change to the clipboard
  changeCount: () => number
  send: () => void
  // Called in place of send when the clipboard holds another change by then
  skip: () => void
}

// A paste that waits before it is sent, and can be cancelled until then
export function createPaste({ seconds, after, changeCount, send, skip }: Means): Paste {
  const delay = createDelay(after)

  return {
    start: (chosen) => {
      delay.start(seconds, () => {
        if (changeCount() === chosen) send()
        else skip()
      })
    },
    cancel: delay.cancel,
  }
}

type Origin = Pick<Clip, "app" | "rich">

interface PastedOrigin {
  // Keeps where a clip came from, for the change to the clipboard that pasting it made
  keep: (clip: Clip, changeCount: number) => void
  // The origin of a change that a paste made, or null for any other. It is given once, and a later change discards it.
  take: (changeCount: number) => Origin | null
}

// Where the last pasted clip came from. Its text is left out, since this outlives a lock.
export function createPastedOrigin(): PastedOrigin {
  let kept: { origin: Origin; changeCount: number } | null = null

  return {
    keep: ({ app, rich }, changeCount) => {
      kept = { origin: { app, rich }, changeCount }
    },
    take: (changeCount) => {
      if (!kept || changeCount < kept.changeCount) return null
      const { origin, changeCount: pastedAt } = kept
      kept = null
      return changeCount === pastedAt ? origin : null
    },
  }
}
