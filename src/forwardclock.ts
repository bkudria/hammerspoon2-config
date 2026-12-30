// Reads a clock for measuring how long ago something was: when that clock is set back, this one goes on from its last
// reading. It is no longer the time of day then.
export function createForwardClock(clock: () => number = Date.now): () => number {
  let last = -Infinity
  let lead = 0

  return () => {
    const time = clock()
    lead = Math.max(lead, last - time)
    last = time + lead
    return last
  }
}
