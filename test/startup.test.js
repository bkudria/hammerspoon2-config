"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { startModules, startupProblems } = require("../out/src/startup")

// A clock that moves on by the given nanoseconds each time it is read.
function steppingClock(...steps) {
  let now = 0
  return () => (now += steps.shift() ?? 0)
}

test("every module starts, in order, even after one fails", () => {
  const started = []
  startModules(
    {
      first: () => started.push("first"),
      broken: () => {
        throw new Error("Deliberate failure")
      },
      last: () => started.push("last"),
    },
    steppingClock(),
  )
  assert.deepEqual(started, ["first", "last"])
})

test("the report names each module, with how long it took to start and why it failed", () => {
  const failure = new Error("Deliberate failure")
  const report = startModules(
    {
      clock: () => {},
      broken: () => {
        throw failure
      },
    },
    steppingClock(0, 3_400, 0, 1_234_567),
  )
  assert.deepEqual(report, [
    { name: "clock", microseconds: 3 },
    { name: "broken", microseconds: 1235, error: failure },
  ])
})

test("a start in which every key bound and every module started has no problems", () => {
  assert.deepEqual(startupProblems([], [{ name: "clock", microseconds: 3 }]), [])
})

test("the problems of a start are those of its keys, then each module that failed with why", () => {
  const starts = [
    { name: "clock", microseconds: 3 },
    { name: "cloak", microseconds: 12_804, error: new Error("Deliberate failure") },
  ]
  assert.deepEqual(startupProblems(["Could not bind Hyper f25 (Open Chrome)"], starts), [
    "Could not bind Hyper f25 (Open Chrome)",
    "cloak failed to start after 12804 µs: Error: Deliberate failure",
  ])
})
