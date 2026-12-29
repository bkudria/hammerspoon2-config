"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { reportStartup, startModules } = require("../out/src/startup")
const { loadOutcome } = require("../scripts/load-outcome")

const message = (level, text) => ({ level, message: text })

const started = message("debug", "Loading user config from: file:///Users/someone/.config/Hammerspoon2/init.js...")
const loadingModule = message("debug", "Loading module: ui")
const complete = message("debug", "User config complete")
const exception = message("error", "JavaScript Exception: Error: Deliberate failure")
const trace = message("error", "Stack trace: @file:///Users/someone/.config/Hammerspoon2/out/config.js:4:16")
const failed = message("error", "User config failed to load")

test("a load that completed has loaded", () => {
  assert.deepEqual(loadOutcome([started, loadingModule, complete]), { status: "loaded" })
})

test("a load that threw has failed, with the errors it logged", () => {
  assert.deepEqual(loadOutcome([started, loadingModule, exception, trace, failed]), {
    status: "failed",
    errors: [exception.message, trace.message],
  })
})

test("a load that completed after logging errors has loaded with errors", () => {
  const startedClock = message("javascript", "Started clock in 213 µs")
  const unbound = message("error", "hs.hotkey.bind(): failed to enable hotkey: cmd,alt,shift,ctrl, 'f17'")
  const brokenModule = message("error", "cloak failed to start after 12804 µs: Error: Deliberate failure")

  assert.deepEqual(loadOutcome([started, unbound, startedClock, brokenModule, complete]), {
    status: "loadedWithErrors",
    errors: [unbound.message, brokenModule.message],
  })
})

test("an error logged after the load completed is not one of its errors", () => {
  const later = message("error", "JavaScript Exception: Error: from a timer in the new config")
  assert.deepEqual(loadOutcome([started, complete, later]), { status: "loaded" })
})

const stillStarting = (name) => message("javascript", `Still starting ${name}`)
const startedLate = (name) => message("javascript", `Started ${name} in 48213 µs`)
const failedLate = (name) => message("error", `${name} failed to start after 48213 µs: Error: Deliberate failure`)

test("a load that completed with modules still starting is starting, and names them", () => {
  const messages = [started, stillStarting("clipboard"), stillStarting("deck"), complete]
  assert.deepEqual(loadOutcome(messages), { status: "starting", modules: ["clipboard", "deck"], errors: [] })
  assert.deepEqual(loadOutcome([...messages, startedLate("clipboard")]), {
    status: "starting",
    modules: ["deck"],
    errors: [],
  })
})

test("a load has loaded once each module that was still starting has started", () => {
  const messages = [started, stillStarting("clipboard"), stillStarting("deck"), complete]
  assert.deepEqual(loadOutcome([...messages, startedLate("deck"), startedLate("clipboard")]), { status: "loaded" })
})

test("a module that fails to start after the load completed is one of its errors", () => {
  assert.deepEqual(loadOutcome([started, stillStarting("clipboard"), complete, failedLate("clipboard")]), {
    status: "loadedWithErrors",
    errors: [failedLate("clipboard").message],
  })
})

test("every error logged until the last module has finished starting counts, and none after it", () => {
  const during = message("error", "JavaScript Exception: Error: from a timer while a module was starting")
  const after = message("error", "JavaScript Exception: Error: from a timer after that")
  const messages = [started, stillStarting("clipboard"), complete, during]

  assert.deepEqual(loadOutcome(messages), { status: "starting", modules: ["clipboard"], errors: [during.message] })
  assert.deepEqual(loadOutcome([...messages, startedLate("clipboard"), after]), {
    status: "loadedWithErrors",
    errors: [during.message],
  })
})

test("a load that has started and not finished is still loading", () => {
  assert.deepEqual(loadOutcome([started, loadingModule]), { status: "loading" })
})

test("before the reload has started, it is still loading", () => {
  const destroying = message("debug", "Destroying JSContext: 5EBEDC59-0E6C-42A8-AE21-C13E8800EBD4")
  assert.deepEqual(loadOutcome([]), { status: "loading" })
  assert.deepEqual(loadOutcome([destroying]), { status: "loading" })
})

test("only the latest load counts", () => {
  const earlierFailure = [started, exception, trace, failed]
  const earlierSuccess = [started, complete]
  assert.deepEqual(loadOutcome([...earlierFailure, started, complete]), { status: "loaded" })
  assert.deepEqual(loadOutcome([...earlierFailure, started]), { status: "loading" })
  assert.deepEqual(loadOutcome([...earlierSuccess, started, exception, trace, failed]), {
    status: "failed",
    errors: [exception.message, trace.message],
  })
})

test("an error logged before the load is not one of its errors", () => {
  const unrelated = message("error", "JavaScript Exception: Error: from a timer before the reload")
  assert.deepEqual(loadOutcome([unrelated, started, exception, trace, failed]), {
    status: "failed",
    errors: [exception.message, trace.message],
  })
})

// The console of a load whose config starts these modules and reports on them, as the config itself words it
function loadWith(modules) {
  const messages = [started]
  const starts = startModules(modules, () => 0)
  reportStartup([], starts, {
    log: (text) => messages.push(message("javascript", text)),
    error: (text) => messages.push(message("error", text)),
    alarm: () => {},
  })
  messages.push(complete)
  return { messages, finished: Promise.all(starts.map((start) => start.finished)) }
}

test("the report of a start that ends after the load is understood, whether it succeeds or fails", async () => {
  let finishClipboard
  let failDeck
  const { messages, finished } = loadWith({
    clock: () => {},
    clipboard: () => new Promise((resolve) => (finishClipboard = resolve)),
    deck: () => new Promise((_, reject) => (failDeck = reject)),
  })
  assert.deepEqual(loadOutcome(messages), { status: "starting", modules: ["clipboard", "deck"], errors: [] })

  finishClipboard()
  await new Promise(setImmediate)
  assert.deepEqual(loadOutcome(messages), { status: "starting", modules: ["deck"], errors: [] })

  failDeck(new Error("Deliberate failure"))
  await finished
  assert.deepEqual(loadOutcome(messages), {
    status: "loadedWithErrors",
    errors: ["deck failed to start after 0 µs: Error: Deliberate failure"],
  })
})

test("the report of a start in which every module has started is understood as loaded", async () => {
  const { messages, finished } = loadWith({ clock: () => {}, clipboard: () => Promise.resolve() })
  await finished
  assert.deepEqual(loadOutcome(messages), { status: "loaded" })
})

test("the report of a module that fails at once is understood as an error of the load", () => {
  const { messages } = loadWith({
    cloak: () => {
      throw new Error("Deliberate failure")
    },
  })
  assert.deepEqual(loadOutcome(messages), {
    status: "loadedWithErrors",
    errors: ["cloak failed to start after 0 µs: Error: Deliberate failure"],
  })
})
