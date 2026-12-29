interface Paste {
  // Sends the paste after the delay, in place of one that is still waiting
  start: () => void
  cancel: () => void
}

interface Means {
  seconds: number
  after: (seconds: number, action: () => void) => { stop: () => void }
  send: () => void
}

// A paste that waits before it is sent, and can be cancelled until then
export function createPaste({ seconds, after, send }: Means): Paste {
  let waiting: { stop: () => void } | null = null

  const cancel = (): void => {
    waiting?.stop()
    waiting = null
  }

  return {
    start: () => {
      cancel()
      waiting = after(seconds, () => {
        waiting = null
        send()
      })
    },
    cancel,
  }
}
