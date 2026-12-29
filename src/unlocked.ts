import { type Clip, type Rich, searchable, type SearchableClip, withClip } from "./clips"
import type { Reading } from "./history"

interface Unlocked {
  // Opens the chooser, after asking for the key when the history is locked. Closes it when it is open.
  toggle: () => Promise<void>
  // Forgets the decrypted clips, and closes the chooser that shows them
  lock: () => void
  // Starts the time until the history locks again
  used: () => void
  add: (copied: Clip) => void
  // None while the history is locked
  clips: () => SearchableClip[]
  richOf: (clip: Clip) => Rich | null
}

interface Means {
  // How long the history stays unlocked after its last use
  seconds: number
  // Null when the user cancels
  askForKey: () => Promise<Uint8Array | null>
  read: (key: Uint8Array) => Pick<Reading, "clips" | "richOf">
  // Shows a chooser, which calls onHide however it closes
  show: (onHide: () => void) => { hide: () => void }
  after: (seconds: number, action: () => void) => { stop: () => void }
  now: () => number
}

// The one holder of what the history shows while it is unlocked: the decrypted clips, their chooser and the time left
export function createUnlocked({ seconds, askForKey, read, show, after, now }: Means): Unlocked {
  let held: { clips: SearchableClip[]; richOf: Reading["richOf"] } | null = null
  let expiry: { timer: { stop: () => void }; at: number } | null = null
  let chooser: { hide: () => void } | null = null
  let unlocking = false

  const lock = (): void => {
    expiry?.timer.stop()
    expiry = null
    held = null
    chooser?.hide()
  }

  const used = (): void => {
    if (!held) return
    expiry?.timer.stop()
    expiry = { timer: after(seconds, lock), at: now() + seconds * 1000 }
  }

  const choose = (): void => {
    used()
    chooser = show(() => {
      chooser = null
      used()
    })
  }

  const unlock = async (): Promise<void> => {
    unlocking = true
    try {
      const key = await askForKey()
      if (key === null) return
      const { clips, richOf } = read(key)
      held = { clips: searchable(clips), richOf }
      choose()
    } finally {
      unlocking = false
    }
  }

  return {
    toggle: async () => {
      if (chooser) return chooser.hide()
      if (unlocking) return
      // The time is checked too, since a timer can be late
      if (expiry && now() < expiry.at) return choose()
      lock()
      await unlock()
    },
    lock,
    used,
    add: (copied) => {
      if (held) held.clips = withClip(held.clips, copied)
    },
    clips: () => held?.clips ?? [],
    richOf: (clip) => held?.richOf(clip) ?? null,
  }
}
