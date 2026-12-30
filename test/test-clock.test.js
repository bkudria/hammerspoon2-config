"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createTestClock } = require("./support/test-clock")

test("a timer fires once, when its time has passed, and finds the clock there", () => {
  const clock = createTestClock(1000)
  const fired = []
  clock.after(0.5, () => fired.push(clock.now()))
  clock.pass(0.25)
  assert.deepEqual(fired, [])
  clock.pass(0.25)
  clock.pass(1)
  assert.deepEqual(fired, [1500])
})

test("timers that are due together fire in the order of their times, and one can stop another", () => {
  const clock = createTestClock()
  const fired = []
  const last = clock.after(3, () => fired.push("last"))
  clock.after(2, () => {
    fired.push("second")
    last.stop()
  })
  clock.after(1, () => fired.push("first"))
  clock.pass(3)
  assert.deepEqual(fired, ["first", "second"])
})

test("a timer that another one starts waits its whole time", () => {
  const clock = createTestClock()
  const fired = []
  clock.after(1, () => clock.after(1, () => fired.push("chained")))
  clock.pass(5)
  assert.deepEqual(fired, [])
  clock.pass(1)
  assert.deepEqual(fired, ["chained"])
})

test("a repeating timer fires at most once each time that time passes, until it is stopped", () => {
  const clock = createTestClock()
  let fired = 0
  const timer = clock.every(1, () => fired++)
  clock.pass(5)
  assert.equal(fired, 1)
  clock.pass(0.5)
  assert.equal(fired, 1)
  clock.pass(0.5)
  assert.equal(fired, 2)
  timer.stop()
  clock.pass(5)
  assert.equal(fired, 2)
})

test("a repeating timer that stops itself does not fire again", () => {
  const clock = createTestClock()
  let fired = 0
  const timer = clock.every(1, () => {
    fired++
    timer.stop()
  })
  clock.pass(1)
  clock.pass(1)
  assert.equal(fired, 1)
})

test("time can pass with the timers late, which then fire the next time that it passes", () => {
  const clock = createTestClock()
  const fired = []
  clock.after(1, () => fired.push(clock.now()))
  clock.passWithTimersLate(2)
  assert.equal(clock.now(), 2000)
  assert.deepEqual(fired, [])
  clock.pass(0)
  assert.deepEqual(fired, [2000])
})

test("a clock that is set back leaves a timer as long to wait as before", () => {
  const clock = createTestClock(10_000)
  const fired = []
  clock.after(2, () => fired.push(clock.now()))
  clock.pass(1)
  clock.setBack(5)
  assert.equal(clock.now(), 6000)
  clock.pass(0.5)
  assert.deepEqual(fired, [])
  clock.pass(0.5)
  assert.deepEqual(fired, [7000])
})
