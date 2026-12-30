"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createOwnState } = require("../out/src/deck/ownstate")
const { createTestClock } = require("./support/test-clock")

const volume = { label: "Volume" }
const contrast = { label: "Contrast" }
const waiting = { id: "one", status: "waiting" }

function ownState() {
  const clock = createTestClock()
  let changes = 0
  const state = createOwnState(() => changes++, clock.now, clock.after)
  const { pass, passWithTimersLate, setBack } = clock
  return { ...state, pass, passWithTimersLate, setBack, changes: () => changes }
}

const minutes = (count) => count * 60

// How long the deck stays touched after a touch
const touchLasts = 30
const quietAfter = 10

// A deck that has not been touched, with nothing going on around it
const resting = {
  touched: false,
  turning: null,
  quiet: true,
  dark: false,
  blinking: [],
  blink: false,
  slowBlink: false,
  nudged: false,
}

test("the deck is touched until 30 seconds after its last touch", () => {
  const { touch, current, pass } = ownState()
  assert.equal(current().touched, false)

  touch(false)
  pass(20)
  touch(false)
  pass(29)
  assert.equal(current().touched, true)

  pass(1)
  assert.equal(current().touched, false)
})

test("a deck with a control held stays touched, until 30 seconds after a touch with none held", () => {
  const { touch, current, pass } = ownState()
  touch(true)
  pass(minutes(1))
  assert.equal(current().touched, true)

  touch(false)
  assert.equal(current().touched, true)
  pass(touchLasts)
  assert.equal(current().touched, false)
})

test("the deck is turning until a second after a dial was last turned, and says which dial", () => {
  const { turn, current, pass } = ownState()
  assert.equal(current().turning, null)

  turn(volume)
  pass(0.5)
  turn(contrast)
  pass(0.75)
  assert.equal(current().turning, contrast)

  pass(0.25)
  assert.equal(current().turning, null)
})

test("a touch and a turn each end in their own time", () => {
  const { touch, turn, current, pass } = ownState()
  turn(volume)
  pass(0.5)
  touch(false)
  pass(0.5)
  assert.deepEqual(current(), { ...resting, touched: true, quiet: false })
  pass(touchLasts - 0.5)
  assert.deepEqual(current(), resting)
})

test("the deck is quiet from 10 seconds after its last touch, until the next one", () => {
  const { touch, current, pass, changes } = ownState()
  touch(false)
  pass(quietAfter - 0.5)
  assert.equal(current().quiet, false)

  const told = changes()
  pass(0.5)
  assert.deepEqual(current(), { ...resting, touched: true })
  assert.equal(changes(), told + 1)

  touch(false)
  assert.deepEqual(current(), { ...resting, touched: true, quiet: false })
})

test("a deck that has not been touched is quiet", () => {
  const { current } = ownState()
  assert.deepEqual(current(), resting)
})

test("a deck with a control held is not quiet, however long it is held", () => {
  const { touch, current, pass } = ownState()
  touch(true)
  pass(minutes(10))
  assert.equal(current().quiet, false)

  touch(false)
  pass(quietAfter)
  assert.equal(current().quiet, true)
})

test("a change that its timer missed is told when the state is worked out again", () => {
  const { touch, refresh, current, pass, passWithTimersLate, changes } = ownState()
  touch(false)
  const told = changes()

  passWithTimersLate(minutes(5))
  assert.equal(current().quiet, true)
  assert.equal(changes(), told)
  refresh()
  assert.equal(changes(), told + 1)

  pass(minutes(5))
  assert.equal(changes(), told + 1)
})

test("the deck is dark while the screens are asleep or the Mac is locked, until both have ended", () => {
  const { power, current, changes } = ownState()
  assert.equal(current().dark, false)

  power({ asleep: true })
  assert.equal(current().dark, true)
  assert.equal(changes(), 1)
  power({ locked: true })
  power({ asleep: false })
  assert.equal(current().dark, true)
  assert.equal(changes(), 1)

  power({ locked: false })
  assert.equal(current().dark, false)
  assert.equal(changes(), 2)
})

test("a dark deck stays dark when what was touched and turned is forgotten", () => {
  const { power, touch, forget, current } = ownState()
  power({ locked: true })
  touch(false)
  forget()
  assert.deepEqual(current(), { ...resting, dark: true })
})

test("each change is told once, when it happens", () => {
  const { touch, turn, pass, changes } = ownState()
  touch(false)
  assert.equal(changes(), 1)
  touch(false)
  assert.equal(changes(), 1)
  pass(touchLasts)
  assert.equal(changes(), 2)

  turn(volume)
  assert.equal(changes(), 3)
  turn(contrast)
  assert.equal(changes(), 4)
  pass(1)
  assert.equal(changes(), 5)
})

test("what is forgotten is gone at once, and nothing ends later", () => {
  const { touch, turn, forget, current, pass, changes } = ownState()
  touch(true)
  turn(volume)
  forget()
  assert.deepEqual(current(), resting)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})

// How long the deck is in a blink, and how long between two
const blink = 0.4

test("while a session needs attention the deck blinks: in and out every 0.4 seconds, starting out", () => {
  const { attend, current, pass, changes } = ownState()
  attend([waiting])
  assert.equal(current().blink, false)
  assert.equal(changes(), 1)

  pass(blink - 0.1)
  assert.equal(current().blink, false)
  pass(0.1)
  assert.equal(current().blink, true)
  assert.equal(changes(), 2)
  pass(blink)
  assert.equal(current().blink, false)
  pass(blink)
  assert.equal(current().blink, true)
  assert.equal(changes(), 4)
})

test("the slow blink takes twice as long, and starts out too", () => {
  const { attend, current, pass } = ownState()
  attend([waiting])
  const seen = Array.from({ length: 5 }, () => {
    const { slowBlink } = current()
    pass(blink)
    return slowBlink
  })
  assert.deepEqual(seen, [false, false, true, true, false])

  pass(blink)
  assert.equal(current().slowBlink, true)
  attend([])
  assert.equal(current().slowBlink, false)
})

test("the deck goes on blinking when the time to blink comes while the state is being worked out", () => {
  for (const readingsBefore of [0, 1, 2, 3]) {
    const clock = createTestClock()
    let readingsLeft = Infinity
    const now = () => {
      if (readingsLeft === 0) clock.passWithTimersLate(0.001)
      readingsLeft -= 1
      return clock.now()
    }
    let changes = 0
    const { attend, refresh } = createOwnState(() => changes++, now, clock.after)
    attend([waiting])
    changes = 0
    clock.pass(blink - 0.001)

    readingsLeft = readingsBefore
    refresh()
    clock.pass(blink / 2)
    assert.equal(changes, 1, `in, with ${readingsBefore} readings before it`)
    clock.pass(blink)
    assert.equal(changes, 2, `out, with ${readingsBefore} readings before it`)
  }
})

test("the blink ends at once when no session needs attention, and nothing changes later", () => {
  const { attend, current, pass, changes } = ownState()
  attend([waiting])
  pass(blink)
  attend([])
  assert.equal(current().blink, false)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})

test("hearing again that a session needs attention doesn't start the blink over", () => {
  const { attend, current, pass } = ownState()
  attend([waiting])
  pass(blink)
  pass(blink / 2)
  attend([waiting])
  assert.equal(current().blink, true)
  pass(blink / 2)
  assert.equal(current().blink, false)
})

test("a deck goes on blinking when what was touched and turned is forgotten", () => {
  const { attend, forget, current, pass } = ownState()
  attend([waiting])
  pass(blink)
  forget()
  assert.equal(current().blink, true)
  pass(blink)
  assert.equal(current().blink, false)
})

test("a session blinks for a minute, and then nothing changes later", () => {
  const { attend, current, pass, changes } = ownState()
  attend([waiting])
  pass(minutes(1) - 0.1)
  assert.deepEqual(current().blinking, ["one"])
  pass(0.1)
  assert.deepEqual(current(), resting)

  const told = changes()
  pass(minutes(1))
  attend([waiting])
  assert.deepEqual(current(), resting)
  assert.equal(changes(), told)
})

test("each session blinks for a minute of its own", () => {
  const { attend, current, pass, changes } = ownState()
  const done = { id: "two", status: "done" }
  attend([waiting])
  pass(50.1)
  attend([waiting, done])
  assert.deepEqual(current().blinking, ["one", "two"])

  pass(9.8)
  const told = changes()
  pass(0.1)
  assert.deepEqual(current().blinking, ["two"])
  assert.equal(changes(), told + 1)
  pass(50)
  assert.deepEqual(current().blinking, ["two"])
  pass(0.1)
  assert.deepEqual(current().blinking, [])
})

test("a session whose status changes starts a new minute, as does one that comes back to its status", () => {
  const { attend, current, pass } = ownState()
  attend([waiting])
  pass(minutes(1))
  attend([{ ...waiting, status: "done" }])
  assert.deepEqual(current().blinking, ["one"])

  pass(minutes(1))
  attend([])
  attend([{ ...waiting, status: "done" }])
  assert.deepEqual(current().blinking, ["one"])
})

test("a blink that starts after every other has ended starts out of it", () => {
  const { attend, current, pass } = ownState()
  attend([waiting])
  pass(minutes(1) + blink)
  attend([waiting, { id: "two", status: "waiting" }])
  assert.equal(current().blink, false)
  pass(blink)
  assert.equal(current().blink, true)
})

test("a nudge lasts 5 seconds, and neither touches the deck nor ends its quiet", () => {
  const { nudge, current, pass, changes } = ownState()
  nudge()
  assert.deepEqual(current(), { ...resting, nudged: true })
  assert.equal(changes(), 1)

  pass(4.5)
  assert.equal(current().nudged, true)
  pass(0.5)
  assert.deepEqual(current(), resting)
  assert.equal(changes(), 2)
})

test("a nudge during a nudge makes it last 5 seconds from then", () => {
  const { nudge, current, pass, changes } = ownState()
  nudge()
  pass(3)
  nudge()
  assert.equal(changes(), 1)
  pass(3)
  assert.equal(current().nudged, true)
  pass(2)
  assert.equal(current().nudged, false)
})

test("what has ended stays ended when the clock is set back, to within it or to before it", () => {
  for (const seconds of [minutes(2) - 0.5, minutes(60)]) {
    const { touch, turn, nudge, attend, refresh, current, pass, setBack } = ownState()
    touch(false)
    turn(volume)
    nudge()
    attend([waiting])
    pass(minutes(1))
    pass(minutes(1))
    setBack(seconds)
    refresh()
    assert.deepEqual(current(), resting, `set back ${seconds} seconds`)
  }
})

test("a blink goes on when the clock is set back", () => {
  const { attend, current, pass, setBack } = ownState()
  attend([waiting])
  pass(blink)
  setBack(minutes(60))
  assert.equal(current().blink, true)
  pass(blink)
  assert.equal(current().blink, false)
})
