"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createDelay } = require("../out/src/delay")
const { createTestClock } = require("./support/test-clock")

function setUp() {
  const clock = createTestClock()
  return { delay: createDelay(clock.after), pass: clock.pass, ran: [] }
}

test("an action runs once, when its delay is over", () => {
  const { delay, pass, ran } = setUp()
  delay.start(2, () => ran.push("action"))
  pass(1)
  assert.deepEqual(ran, [])
  pass(1)
  pass(10)
  assert.deepEqual(ran, ["action"])
})

test("starting again replaces the action that waits, and waits the whole new delay", () => {
  const { delay, pass, ran } = setUp()
  delay.start(2, () => ran.push("first"))
  pass(1)
  delay.start(3, () => ran.push("second"))
  pass(2)
  assert.deepEqual(ran, [])
  pass(1)
  assert.deepEqual(ran, ["second"])
})

test("a cancelled action never runs, and another can be started", () => {
  const { delay, pass, ran } = setUp()
  delay.cancel()
  delay.start(1, () => ran.push("cancelled"))
  delay.cancel()
  pass(1)
  delay.start(1, () => ran.push("next"))
  pass(1)
  assert.deepEqual(ran, ["next"])
})

test("an action can start the next one, even when it fails afterwards", () => {
  const { delay, pass, ran } = setUp()
  delay.start(1, () => {
    delay.start(1, () => ran.push("next"))
    throw new Error("Deliberate failure")
  })
  assert.throws(() => pass(1), /Deliberate failure/)
  pass(1)
  assert.deepEqual(ran, ["next"])
})
