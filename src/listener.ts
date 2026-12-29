interface Means {
  // Runs the listener. It is over once onExit is called, which happens after stop too, and never before this returns.
  start: (onOutput: (output: string) => void, onExit: (reason: string) => void) => { stop: () => void }
  // Takes in what the listener prints, and says when it has printed a whole line
  reader: (onWholeLine: () => void) => (output: string) => void
  // Runs one task at a time, the commands that must not overlap the listener's start among them
  inTurn: (task: () => Promise<void>) => Promise<void>
  after: (seconds: number, action: () => void) => { stop: () => void }
  answerSeconds: number
  retrySeconds: number
  // Called once for each time a listener that had started goes away, and not for each try while it is gone
  onLost: (reason: string) => void
}

// A program that keeps printing, started again whenever it exits. Its turn lasts until its first whole line,
// or until it has exited: one that prints none in time is stopped.
export function createListener({
  start,
  reader,
  inTurn,
  after,
  answerSeconds,
  retrySeconds,
  onLost,
}: Means): () => void {
  const listen = (): void => {
    void inTurn(
      () =>
        new Promise<void>((endTurn) => {
          let answered = false
          let stopping = false
          const read = reader(() => {
            if (stopping) return
            answered = true
            limit.stop()
            endTurn()
          })
          const running = start(read, (reason) => {
            limit.stop()
            endTurn()
            if (answered) onLost(reason)
            after(retrySeconds, listen)
          })
          const limit = after(answerSeconds, () => {
            stopping = true
            running.stop()
          })
        }),
    )
  }

  return listen
}
