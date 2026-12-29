"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createOwnState } = require("../out/src/deck/ownstate")
const { createTestClock } = require("./support/test-clock")

const volume = { label: "Volume" }
const contrast = { label: "Contrast" }

function ownState() {
  const clock = createTestClock()
  let changes = 0
  const state = createOwnState(() => changes++, clock.now, clock.after)
  return { ...state, pass: clock.pass, passWithTimersLate: clock.passWithTimersLate, changes: () => changes }
}

const minutes = (count) => count * 60

// How long the deck stays touched after a touch
const touchLasts = 30

// A deck that has not been touched, with nothing going on around it
const resting = {
  touched: false,
  turning: false,
  quiet: true,
  dark: false,
  blink: false,
  slowBlink: false,
  nudged: false,
  menu: null,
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
  const { turn, current, turned, pass } = ownState()
  assert.equal(current().turning, false)
  assert.equal(turned(), null)

  turn(volume)
  pass(0.5)
  turn(contrast)
  pass(0.75)
  assert.equal(current().turning, true)
  assert.equal(turned(), contrast)

  pass(0.25)
  assert.equal(current().turning, false)
  assert.equal(turned(), null)
})

test("a touch and a turn each end in their own time", () => {
  const { touch, turn, current, pass } = ownState()
  turn(volume)
  pass(0.5)
  touch(false)
  pass(0.5)
  assert.deepEqual(current(), { ...resting, touched: true, quiet: false })
  pass(touchLasts - 0.5)
  assert.deepEqual(current(), { ...resting, quiet: false })
})

test("the deck is quiet from two minutes after its last touch, until the next one", () => {
  const { touch, current, pass, changes } = ownState()
  touch(false)
  pass(touchLasts)
  pass(minutes(2) - touchLasts - 0.5)
  assert.equal(current().quiet, false)

  const told = changes()
  pass(0.5)
  assert.equal(current().quiet, true)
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
  pass(minutes(2))
  assert.equal(current().quiet, true)
})

test("a change that its timer missed is told when the state is worked out again", () => {
  const { touch, refresh, current, pass, passWithTimersLate, changes } = ownState()
  touch(false)
  pass(touchLasts)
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
  const { touch, turn, forget, current, turned, pass, changes } = ownState()
  touch(true)
  turn(volume)
  forget()
  assert.deepEqual(current(), resting)
  assert.equal(turned(), null)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})

// How long the deck is in a blink, and how long between two
const blink = 0.4

test("while a session needs attention the deck blinks: in and out every 0.4 seconds, starting out", () => {
  const { attend, current, pass, changes } = ownState()
  attend(true)
  assert.equal(current().blink, false)
  assert.equal(changes(), 0)

  pass(blink - 0.1)
  assert.equal(current().blink, false)
  pass(0.1)
  assert.equal(current().blink, true)
  assert.equal(changes(), 1)
  pass(blink)
  assert.equal(current().blink, false)
  pass(blink)
  assert.equal(current().blink, true)
  assert.equal(changes(), 3)
})

test("the slow blink takes twice as long, and starts out too", () => {
  const { attend, current, pass } = ownState()
  attend(true)
  const seen = Array.from({ length: 5 }, () => {
    const { slowBlink } = current()
    pass(blink)
    return slowBlink
  })
  assert.deepEqual(seen, [false, false, true, true, false])

  pass(blink)
  assert.equal(current().slowBlink, true)
  attend(false)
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
    attend(true)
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
  attend(true)
  pass(blink)
  attend(false)
  assert.equal(current().blink, false)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})

test("hearing again that a session needs attention doesn't start the blink over", () => {
  const { attend, current, pass } = ownState()
  attend(true)
  pass(blink)
  pass(blink / 2)
  attend(true)
  assert.equal(current().blink, true)
  pass(blink / 2)
  assert.equal(current().blink, false)
})

test("a deck goes on blinking when what was touched and turned is forgotten", () => {
  const { attend, forget, current, pass } = ownState()
  attend(true)
  pass(blink)
  forget()
  assert.equal(current().blink, true)
  pass(blink)
  assert.equal(current().blink, false)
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

test("a menu that is opened stays open until a minute after the last touch", () => {
  const { touch, openMenu, current, pass, changes } = ownState()
  touch(false)
  const told = changes()
  openMenu("sessions")
  assert.equal(current().menu, "sessions")
  assert.equal(changes(), told + 1)

  pass(40)
  touch(false)
  pass(59)
  assert.equal(current().menu, "sessions")
  pass(1)
  assert.equal(current().menu, null)
})

test("a menu stays open for as long as a control is held", () => {
  const { touch, openMenu, current, pass } = ownState()
  touch(true)
  openMenu("sessions")
  pass(minutes(5))
  assert.equal(current().menu, "sessions")

  touch(false)
  pass(minutes(1))
  assert.equal(current().menu, null)
})

test("a menu that is closed is closed at once, and one that closed by itself doesn't open with a later touch", () => {
  const { touch, openMenu, closeMenu, current, pass, changes } = ownState()
  touch(false)
  openMenu("sessions")
  const told = changes()
  closeMenu()
  assert.equal(current().menu, null)
  assert.equal(changes(), told + 1)

  openMenu("sessions")
  pass(minutes(1))
  touch(false)
  assert.equal(current().menu, null)
})

test("a menu is closed when what was touched and turned is forgotten", () => {
  const { touch, openMenu, forget, current } = ownState()
  touch(false)
  openMenu("sessions")
  forget()
  assert.equal(current().menu, null)
})
