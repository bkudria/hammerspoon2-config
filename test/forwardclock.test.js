"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createForwardClock } = require("../out/src/forwardclock")
const { createTestClock } = require("./support/test-clock")

test("a forward clock goes along with the clock it reads", () => {
  const clock = createTestClock(1000)
  const now = createForwardClock(clock.now)
  assert.equal(now(), 1000)
  clock.pass(5)
  assert.equal(now(), 6000)
})

test("a forward clock goes on from its last reading each time the clock it reads is set back", () => {
  const clock = createTestClock(10_000)
  const now = createForwardClock(clock.now)
  now()
  clock.setBack(3)
  assert.equal(now(), 10_000)
  clock.pass(1)
  assert.equal(now(), 11_000)
  clock.setBack(5)
  assert.equal(now(), 11_000)
  clock.pass(2)
  assert.equal(now(), 13_000)
})
