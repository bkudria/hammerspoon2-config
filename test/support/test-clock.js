"use strict"

// A clock and its timers, which move only when the test says so. It counts milliseconds, as Date.now does, and its
// timers take seconds, as Hammerspoon 2's do.
function createTestClock(start = 0) {
  let time = start
  let passed = 0
  const waiting = new Set()

  const add = (seconds, action, repeats) => {
    const timer = { due: time + seconds * 1000, seconds, action, repeats }
    waiting.add(timer)
    return { stop: () => waiting.delete(timer) }
  }

  const fire = (timer) => {
    if (timer.repeats) timer.due = time + timer.seconds * 1000
    else waiting.delete(timer)
    timer.action()
  }

  const passWithTimersLate = (seconds) => {
    time += seconds * 1000
    passed += seconds * 1000
  }

  return {
    now: () => time,
    // Counts nanoseconds and can't be set back, as hs.timer.absoluteTime does
    absoluteTime: () => passed * 1_000_000,
    after: (seconds, action) => add(seconds, action, false),
    every: (seconds, action) => add(seconds, action, true),
    passWithTimersLate,
    // Sets the clock back, which leaves the timers as long to wait as before
    setBack: (seconds) => {
      time -= seconds * 1000
      for (const timer of waiting) timer.due -= seconds * 1000
    },
    // Moves the time on in one step, and then fires each timer that has come due, once
    pass: (seconds) => {
      passWithTimersLate(seconds)
      const due = [...waiting].filter((timer) => timer.due <= time).toSorted((a, b) => a.due - b.due)
      // One that fired earlier can have stopped it
      for (const timer of due) if (waiting.has(timer)) fire(timer)
    },
  }
}

module.exports = { createTestClock }
