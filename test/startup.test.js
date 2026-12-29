"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { reportStartup, startModules, startupProblems } = require("../out/src/startup")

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

test("a module that starts in the background is timed until it is ready", async () => {
  let ready
  const [start] = startModules(
    { clipboard: () => new Promise((resolve) => (ready = resolve)) },
    steppingClock(0, 5_000_000),
  )
  assert.equal(start.name, "clipboard")
  ready()
  assert.deepEqual(await start.finished, { name: "clipboard", microseconds: 5000 })
})

test("a module that fails in the background finishes with why", async () => {
  const failure = new Error("Deliberate failure")
  const [start] = startModules({ clipboard: () => Promise.reject(failure) }, steppingClock(0, 5_000_000))
  assert.deepEqual(await start.finished, { name: "clipboard", microseconds: 5000, error: failure })
})

// Keeps what a report does, in order.
function recordingSigns() {
  const seen = []
  return {
    seen,
    signs: {
      log: (message) => seen.push(`log: ${message}`),
      error: (message) => seen.push(`error: ${message}`),
      alarm: () => seen.push("alarm"),
    },
  }
}

test("a report lists what started and every problem, and raises the alarm once", () => {
  const { seen, signs } = recordingSigns()
  const failed = { name: "cloak", microseconds: 12, error: new Error("Deliberate failure") }
  reportStartup(["Could not bind Hyper b"], [{ name: "clock", microseconds: 3 }, failed], signs)
  assert.deepEqual(seen, [
    "log: Started clock in 3 µs",
    "error: Could not bind Hyper b",
    "error: cloak failed to start after 12 µs: Error: Deliberate failure",
    "alarm",
  ])
})

test("a module still starting is reported as started only once it is ready, without an alarm", async () => {
  const { seen, signs } = recordingSigns()
  let ready
  const starts = startModules(
    { clipboard: () => new Promise((resolve) => (ready = resolve)), clock: () => {} },
    steppingClock(0, 0, 3_000, 5_000_000),
  )
  reportStartup([], starts, signs)
  assert.deepEqual(seen, ["log: Still starting clipboard", "log: Started clock in 3 µs"])

  ready()
  await starts[0].finished
  assert.deepEqual(seen.slice(2), ["log: Started clipboard in 5003 µs"])
})

test("a failure in the background raises the alarm, and the other modules have started", async () => {
  const { seen, signs } = recordingSigns()
  const starts = startModules(
    { clipboard: () => Promise.reject(new Error("Deliberate failure")), clock: () => {} },
    steppingClock(0, 0, 3_000, 5_000_000),
  )
  reportStartup([], starts, signs)
  await starts[0].finished
  assert.deepEqual(seen, [
    "log: Still starting clipboard",
    "log: Started clock in 3 µs",
    "error: clipboard failed to start after 5003 µs: Error: Deliberate failure",
    "alarm",
  ])
})
