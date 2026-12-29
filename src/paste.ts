interface Paste {
  // Pastes what is on the clipboard now after the delay, in place of a paste that is still waiting
  start: () => void
  cancel: () => void
}

interface Means {
  seconds: number
  after: (seconds: number, action: () => void) => { stop: () => void }
  // Goes up with each change to the clipboard
  changeCount: () => number
  send: () => void
  // Called in place of send when the clipboard has changed during the delay
  skip: () => void
}

// A paste that waits before it is sent, and can be cancelled until then
export function createPaste({ seconds, after, changeCount, send, skip }: Means): Paste {
  let waiting: { stop: () => void } | null = null

  const cancel = (): void => {
    waiting?.stop()
    waiting = null
  }

  return {
    start: () => {
      cancel()
      const chosen = changeCount()
      waiting = after(seconds, () => {
        waiting = null
        if (changeCount() === chosen) send()
        else skip()
      })
    },
    cancel,
  }
}
