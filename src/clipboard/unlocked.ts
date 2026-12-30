import { type After, createDelay } from "../delay"
import { type Clip, type ClipIndex, createClipIndex, type Rich } from "./clips"
import type { Reading } from "./history"

export interface Unlocked {
  // Opens the chooser, after asking for the key when the history is locked. Closes it when it is open.
  toggle: () => Promise<void>
  // Forgets the decrypted clips, closes the chooser that shows them, and gives up an unlock that waits for its key
  lock: () => void
  // Starts the time until the history locks again. False when the history is locked, or locks now as its time is up.
  used: () => boolean
  add: (copied: Clip) => void
  // Finds nothing while the history is locked
  search: ClipIndex["search"]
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
  after?: After
  // Counts nanoseconds, and must not be one that can be set back, which would bring back clips whose time was up
  clock: () => number
  onLock: () => void
}

// A value that is held until it has gone unused for a time
interface Lease<T> {
  hold: (value: T) => void
  drop: () => void
  // Null once the time is up, by the clock too, since a timer can be late
  value: () => T | null
  // Starts the time again. False when nothing is held, or when the time is up, which then ends it.
  renew: () => boolean
}

function createLease<T>(
  { seconds, after, clock }: Pick<Means, "seconds" | "after" | "clock">,
  onEnd: () => void,
): Lease<T> {
  let current: { value: T; at: number } | null = null
  const delay = createDelay(after)

  const drop = (): void => {
    delay.cancel()
    current = null
  }

  const hold = (value: T): void => {
    current = { value, at: clock() + seconds * 1_000_000_000 }
    delay.start(seconds, onEnd)
  }

  return {
    hold,
    drop,
    value: () => (current && clock() < current.at ? current.value : null),
    renew: () => {
      if (!current) return false
      const inTime = clock() < current.at
      if (inTime) hold(current.value)
      else onEnd()
      return inTime
    },
  }
}

// The one holder of what the history shows while it is unlocked: the decrypted clips, their chooser and the time left
export function createUnlocked({ askForKey, read, show, onLock, ...time }: Means): Unlocked {
  let chooser: { hide: () => void } | null = null
  // The unlock that waits for its key. A lock drops it, and its key is then ignored.
  let pending: symbol | null = null

  const lock = (): void => {
    onLock()
    lease.drop()
    pending = null
    chooser?.hide()
  }

  const lease = createLease<{ index: ClipIndex; richOf: Reading["richOf"] }>(time, lock)

  const choose = (): void => {
    chooser = show(() => {
      chooser = null
      lease.renew()
    })
  }

  const unlock = async (): Promise<void> => {
    const mine = Symbol("unlock")
    pending = mine
    try {
      const key = await askForKey()
      if (key === null || pending !== mine) return
      const { clips, richOf } = read(key)
      lease.hold({ index: createClipIndex(clips), richOf })
      choose()
    } finally {
      if (pending === mine) pending = null
    }
  }

  return {
    toggle: async () => {
      if (chooser) return chooser.hide()
      if (pending) return
      if (lease.renew()) return choose()
      await unlock()
    },
    lock,
    used: lease.renew,
    add: (copied) => lease.value()?.index.add(copied),
    search: (query, limit) => lease.value()?.index.search(query, limit) ?? [],
    richOf: (clip) => lease.value()?.richOf(clip) ?? null,
  }
}
