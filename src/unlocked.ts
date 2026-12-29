import { type Clip, type Rich, searchable, type SearchableClip, withClip } from "./clips"
import type { Reading } from "./history"

interface Unlocked {
  // Opens the chooser, after asking for the key when the history is locked. Closes it when it is open.
  toggle: () => Promise<void>
  // Forgets the decrypted clips, closes the chooser that shows them, and gives up an unlock that waits for its key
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
  onLock: () => void
}

interface Expiry {
  restart: () => void
  stop: () => void
  // Whether time is left, by the clock too, since a timer can be late
  running: () => boolean
}

function createExpiry({ seconds, after, now }: Pick<Means, "seconds" | "after" | "now">, onEnd: () => void): Expiry {
  let current: { timer: { stop: () => void }; at: number } | null = null

  const stop = (): void => {
    current?.timer.stop()
    current = null
  }

  return {
    restart: () => {
      stop()
      current = { timer: after(seconds, onEnd), at: now() + seconds * 1000 }
    },
    stop,
    running: () => current !== null && now() < current.at,
  }
}

// The one holder of what the history shows while it is unlocked: the decrypted clips, their chooser and the time left
export function createUnlocked({ askForKey, read, show, onLock, ...time }: Means): Unlocked {
  let held: { clips: SearchableClip[]; richOf: Reading["richOf"] } | null = null
  let chooser: { hide: () => void } | null = null
  // The unlock that waits for its key. A lock drops it, and its key is then ignored.
  let pending: symbol | null = null

  const lock = (): void => {
    onLock()
    expiry.stop()
    held = null
    pending = null
    chooser?.hide()
  }

  const expiry = createExpiry(time, lock)

  const used = (): void => {
    if (held) expiry.restart()
  }

  const choose = (): void => {
    used()
    chooser = show(() => {
      chooser = null
      used()
    })
  }

  const unlock = async (): Promise<void> => {
    const mine = Symbol("unlock")
    pending = mine
    try {
      const key = await askForKey()
      if (key === null || pending !== mine) return
      const { clips, richOf } = read(key)
      held = { clips: searchable(clips), richOf }
      choose()
    } finally {
      if (pending === mine) pending = null
    }
  }

  return {
    toggle: async () => {
      if (chooser) return chooser.hide()
      if (pending) return
      if (expiry.running()) return choose()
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
