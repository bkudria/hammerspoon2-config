export type After = (seconds: number, action: () => void) => { stop: () => void }

// The timers of the Mac, which a delay uses unless it is handed others
export const doAfter: After = (seconds, action) => hs.timer.doAfter(seconds, action)

interface Delay {
  // Runs the action once the time has passed, in place of one that still waits
  start: (seconds: number, action: () => void) => void
  cancel: () => void
}

// Holds one action at a time until it is due
export function createDelay(after: After = doAfter): Delay {
  let waiting: { stop: () => void } | null = null

  const cancel = (): void => {
    waiting?.stop()
    waiting = null
  }

  return {
    start: (seconds, action) => {
      cancel()
      waiting = after(seconds, () => {
        waiting = null
        action()
      })
    },
    cancel,
  }
}
