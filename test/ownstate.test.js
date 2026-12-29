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
  return { ...state, pass: clock.pass, changes: () => changes }
}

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
  assert.deepEqual(current(), { touched: true, turning: false })
  pass(0.5)
  assert.deepEqual(current(), { touched: false, turning: false })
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
  assert.deepEqual(current(), { touched: false, turning: false })
  assert.equal(turned(), null)

  const told = changes()
  pass(5)
  assert.equal(changes(), told)
})
