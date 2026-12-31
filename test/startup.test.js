"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { reportStartup, startModules, startupProblems } = require("../out/src/startup")

// An error as Hammerspoon 2 throws it: its stack holds the frames alone, without the message.
function errorWithStack(message, stack = "") {
  return Object.assign(new Error(message), { stack })
}

// A clock that moves on by the given nanoseconds each time it is read.
function steppingClock(...steps) {
  let now = 0
  return () => (now += steps.shift() ?? 0)
}

test("every module starts, in order, even after one fails", () => {
  const started = []
  const failure = new Error("Deliberate failure")
  const starts = startModules(
    {
      first: () => started.push("first"),
      broken: () => {
        throw failure
      },
      last: () => started.push("last"),
    },
    steppingClock(),
  )
  assert.deepEqual(started, ["first", "last"])
  // What a start returns doesn't matter, such as the number that push gives, unless it is a promise
  assert.deepEqual(starts, [
    { status: "started", name: "first", microseconds: 0 },
    { status: "failed", name: "broken", microseconds: 0, error: failure },
    { status: "started", name: "last", microseconds: 0 },
  ])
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
    { status: "started", name: "clock", microseconds: 3 },
    { status: "failed", name: "broken", microseconds: 1235, error: failure },
  ])
})

test("a start in which every key bound and every module started has no problems", () => {
  assert.deepEqual(startupProblems([], [{ status: "started", name: "clock", microseconds: 3 }]), [])
})

test("the problems of a start are those of its keys, then each module that failed with why", () => {
  const starts = [
    { status: "started", name: "clock", microseconds: 3 },
    { status: "failed", name: "cloak", microseconds: 12_804, error: errorWithStack("Deliberate failure") },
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
  assert.deepEqual(await start.finished, { status: "started", name: "clipboard", microseconds: 5000 })
})

test("a module that fails in the background finishes with why", async () => {
  const failure = new Error("Deliberate failure")
  const [start] = startModules({ clipboard: () => Promise.reject(failure) }, steppingClock(0, 5_000_000))
  assert.deepEqual(await start.finished, { status: "failed", name: "clipboard", microseconds: 5000, error: failure })
})

test("a module that failed with an error is reported with its stack trace, on lines of its own", () => {
  const stack = "showCloak@file:///config/out/src/cloak.js:16:18\n@"
  const failed = {
    status: "failed",
    name: "cloak",
    microseconds: 12,
    error: errorWithStack("Deliberate failure", stack),
  }
  assert.deepEqual(startupProblems([], [failed]), [
    `cloak failed to start after 12 µs: Error: Deliberate failure\n${stack}`,
  ])
})

test("a module that failed with an error without a stack, or with something else, is reported on one line", () => {
  const failed = (error) => ({ status: "failed", name: "cloak", microseconds: 12, error })
  const starts = [failed(errorWithStack("Deliberate failure")), failed("a reason"), failed(null)]
  assert.deepEqual(startupProblems([], starts), [
    "cloak failed to start after 12 µs: Error: Deliberate failure",
    "cloak failed to start after 12 µs: a reason",
    "cloak failed to start after 12 µs: null",
  ])
})

// Keeps what a report does, in order, and apart from that what it publishes.
function recordingSigns() {
  const seen = []
  const published = []
  return {
    seen,
    published,
    signs: {
      publish: (report) => published.push(report),
      log: (message) => seen.push(`log: ${message}`),
      error: (message) => seen.push(`error: ${message}`),
      alarm: () => seen.push("alarm"),
    },
  }
}

test("a report lists what started and every problem, and raises the alarm once", () => {
  const { seen, signs } = recordingSigns()
  const failed = { status: "failed", name: "cloak", microseconds: 12, error: errorWithStack("Deliberate failure") }
  reportStartup(["Could not bind Hyper b"], [{ status: "started", name: "clock", microseconds: 3 }, failed], signs)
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
    { clipboard: () => Promise.reject(errorWithStack("Deliberate failure")), clock: () => {} },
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

test("a module that throws or rejects with undefined has still failed", async () => {
  const { seen, signs } = recordingSigns()
  const starts = startModules(
    {
      cloak: () => {
        throw undefined
      },
      clipboard: () => Promise.reject(undefined),
    },
    steppingClock(),
  )
  reportStartup([], starts, signs)
  await starts[1].finished
  assert.deepEqual(seen, [
    "log: Still starting clipboard",
    "error: cloak failed to start after 0 µs: undefined",
    "alarm",
    "error: clipboard failed to start after 0 µs: undefined",
    "alarm",
  ])
})

test("a start with nothing left to wait for is published as started, with how many keys and modules failed", () => {
  const { published, signs } = recordingSigns()
  const failed = { status: "failed", name: "cloak", microseconds: 12, error: new Error("Deliberate failure") }
  reportStartup(["Could not bind Hyper b"], [{ status: "started", name: "clock", microseconds: 3 }, failed], signs)
  assert.deepEqual(published, [{ status: "started", problems: 2 }])
})

test("the modules still starting are published until the last has started or failed, and then every failure counts", async () => {
  const { published, signs } = recordingSigns()
  let finishClipboard
  let failDeck
  const starts = startModules(
    {
      clock: () => {
        throw new Error("Deliberate failure")
      },
      clipboard: () => new Promise((resolve) => (finishClipboard = resolve)),
      deck: () => new Promise((_, reject) => (failDeck = reject)),
    },
    steppingClock(),
  )
  reportStartup([], starts, signs)
  assert.deepEqual(published, [{ status: "starting", modules: ["clipboard", "deck"] }])

  finishClipboard()
  await starts[1].finished
  assert.deepEqual(published.slice(1), [{ status: "starting", modules: ["deck"] }])

  failDeck(new Error("Deliberate failure"))
  await starts[2].finished
  assert.deepEqual(published.slice(2), [{ status: "started", problems: 2 }])
})
