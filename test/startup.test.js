"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { startModules, startupProblems } = require("../out/src/startup")

// A clock that moves on by the given milliseconds each time it is read.
function steppingClock(...steps) {
  let now = 0
  return () => (now += steps.shift() ?? 0)
}

test("every module starts, in order, even after one fails", () => {
  const started = []
  startModules({
    first: () => started.push("first"),
    broken: () => {
      throw new Error("Deliberate failure")
    },
    last: () => started.push("last"),
  })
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
    steppingClock(0, 3, 0, 1),
  )
  assert.deepEqual(report, [
    { name: "clock", ms: 3 },
    { name: "broken", ms: 1, error: failure },
  ])
})

test("a start in which every key bound and every module started has no problems", () => {
  assert.deepEqual(startupProblems([], [{ name: "clock", ms: 3 }]), [])
})

test("the problems of a start are those of its keys, then each module that failed with why", () => {
  const starts = [
    { name: "clock", ms: 3 },
    { name: "cloak", ms: 13, error: new Error("Deliberate failure") },
  ]
  assert.deepEqual(startupProblems(["Could not bind Hyper f25 (Open Chrome)"], starts), [
    "Could not bind Hyper f25 (Open Chrome)",
    "cloak failed to start after 13 ms: Error: Deliberate failure",
  ])
})
