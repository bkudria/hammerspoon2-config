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

test("the deck is touched until a second after its last touch", () => {
  const { touch, current, pass } = ownState()
  assert.equal(current().touched, false)

  touch(false)
  pass(0.5)
  touch(false)
  pass(0.75)
  assert.equal(current().touched, true)

  pass(0.25)
  assert.equal(current().touched, false)
})

test("a deck with a control held stays touched, until a second after a touch with none held", () => {
  const { touch, current, pass } = ownState()
  touch(true)
  pass(5)
  assert.equal(current().touched, true)

  touch(false)
  assert.equal(current().touched, true)
  pass(1)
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
  assert.deepEqual(current(), { touched: true, turning: false, quiet: false, dark: false })
  pass(0.5)
  assert.deepEqual(current(), { touched: false, turning: false, quiet: false, dark: false })
})

test("the deck is quiet from two minutes after its last touch, until the next one", () => {
  const { touch, current, pass, changes } = ownState()
  touch(false)
  pass(1)
  pass(minutes(2) - 1.5)
  assert.equal(current().quiet, false)

  const told = changes()
  pass(0.5)
  assert.equal(current().quiet, true)
  assert.equal(changes(), told + 1)

  touch(false)
  assert.deepEqual(current(), { touched: true, turning: false, quiet: false, dark: false })
})

test("a deck that has not been touched is quiet", () => {
  const { current } = ownState()
  assert.deepEqual(current(), { touched: false, turning: false, quiet: true, dark: false })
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
  pass(1)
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
  assert.deepEqual(current(), { touched: false, turning: false, quiet: true, dark: true })
})

test("each change is told once, when it happens", () => {
  const { touch, turn, pass, changes } = ownState()
  touch(false)
  assert.equal(changes(), 1)
  touch(false)
  assert.equal(changes(), 1)
  pass(1)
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
  assert.deepEqual(current(), { touched: false, turning: false, quiet: true, dark: false })
  assert.equal(turned(), null)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})
