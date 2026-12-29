"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const vm = require("node:vm")
const { followReload } = require("../scripts/follow-reload")
const { createTestClock } = require("./support/test-clock")

const message = (level, text) => ({ level, message: text })

const started = message("debug", "Loading user config from: file:///Users/someone/.config/Hammerspoon2/init.js...")
const complete = message("debug", "User config complete")
const exception = message("error", "JavaScript Exception: Error: Deliberate failure")
const trace = message("error", "Stack trace: @file:///Users/someone/.config/Hammerspoon2/out/config.js:4:16")
const failed = message("error", "User config failed to load")
const brokenModule = message("error", "cloak failed to start after 12804 µs: Error: Deliberate failure")
const stillStarting = message("javascript", "Still starting clipboard")
const startedLate = message("javascript", "Started clipboard in 48213 µs")
const failedLate = message("error", "clipboard failed to start after 48213 µs: Error: Deliberate failure")
const unboundKey = message("error", "Could not bind Hyper f25 (Open Chrome)")

const callSeconds = 0.05
const thrown = "Error: Deliberate failure\nOn standard error\n"

// Follows a reload of a Hammerspoon 2 that evaluates the lines it is asked, on a clock that only the calls and the
// waits move. Its console holds what an earlier load logged, and after the reload it logs each message once its
// seconds have passed. A call that hangs is one it never answers. With relaunches, a reload starts the app anew after
// a second in which it can't be reached: its console is then empty, and counts from the start again.
async function follow({
  earlier = [started, complete],
  logs = [],
  timeoutSeconds = 10,
  hangs,
  throws,
  relaunches = false,
}) {
  const clock = createTestClock()
  let console = []
  let sequence = 0
  const log = (logged) => console.push({ ...logged, sequence: (sequence += 1) })
  earlier.forEach(log)

  let reloadedAt = null
  let ahead = logs
  const catchUp = () => {
    if (reloadedAt === null) return
    const isDue = ([seconds]) => clock.now() >= reloadedAt + seconds * 1000
    ahead.filter(isDue).forEach(([, logged]) => log(logged))
    ahead = ahead.filter((entry) => !isDue(entry))
  }

  const hs = {
    appinfo: { pid: 100 },
    consoleHistory: ({ since = 0 } = {}) => console.filter((logged) => logged.sequence > since),
    timer: { doAfter: (seconds, action) => action() },
    reload: () => {
      reloadedAt = clock.now()
      if (!relaunches) return
      reloadedAt += 1000
      hs.appinfo.pid += 1
      console = []
      sequence = 0
    },
  }
  let calls = 0
  const ask = (line, timeoutMs) => {
    calls += 1
    if (hangs?.(calls)) {
      clock.passWithTimersLate(timeoutMs / 1000)
      return { ok: false, timedOut: true, detail: `no answer within ${timeoutMs} ms` }
    }
    clock.passWithTimersLate(callSeconds)
    if (reloadedAt > clock.now()) return { ok: false, detail: "no connection" }
    catchUp()
    if (throws === calls) return { ok: false, threw: true, detail: thrown }
    return { ok: true, answer: JSON.stringify(vm.runInNewContext(line, { hs })) ?? "" }
  }
  const wait = async (ms) => clock.passWithTimersLate(ms / 1000)

  const { exitCode, message: said } = await followReload({ ask, now: clock.now, wait, timeoutSeconds })
  return { exitCode, said, seconds: clock.now() / 1000, reloaded: reloadedAt !== null }
}

const atOnce = (...messages) => messages.map((logged) => [0, logged])

test("a load that completes has exit code 0, and what an earlier load logged is left out of it", async () => {
  const { exitCode, said, reloaded } = await follow({
    earlier: [started, exception, failed],
    logs: atOnce(started, complete),
  })
  assert.equal(exitCode, 0)
  assert.equal(said, "Hammerspoon 2 loaded the config.")
  assert.equal(reloaded, true)
})

test("a load that takes a while is waited for", async () => {
  const { exitCode, seconds } = await follow({
    logs: [
      [1, started],
      [3, complete],
    ],
  })
  assert.equal(exitCode, 0)
  assert.ok(seconds >= 3 && seconds < 4, `it took ${seconds} seconds`)
})

test("a load that fails is reported with its errors, with exit code 1", async () => {
  const { exitCode, said } = await follow({ logs: atOnce(started, exception, trace, failed) })
  assert.equal(exitCode, 1)
  assert.equal(said, `Hammerspoon 2 failed to load the config.\n${exception.message}\n${trace.message}`)
})

test("a load that completes with errors is reported with them, with exit code 3", async () => {
  const { exitCode, said } = await follow({ logs: atOnce(started, unboundKey, brokenModule, complete) })
  assert.equal(exitCode, 3)
  assert.equal(said, `Hammerspoon 2 loaded the config with errors.\n${unboundKey.message}\n${brokenModule.message}`)
})

test("a load that does not end is given up on once the timeout has passed", async () => {
  const { exitCode, said, seconds } = await follow({ logs: atOnce(started), timeoutSeconds: 10 })
  assert.equal(exitCode, 1)
  assert.equal(said, "Hammerspoon 2 did not finish loading the config within 10 seconds.")
  assert.ok(seconds >= 10 && seconds < 10.1, `it took ${seconds} seconds`)
})

test("a module that fails to start after the load completed is waited for and reported, with exit code 3", async () => {
  const { exitCode, said } = await follow({ logs: [...atOnce(started, stillStarting, complete), [1, failedLate]] })
  assert.equal(exitCode, 3)
  assert.ok(said.includes(failedLate.message))
})

test("a module that starts after the load completed is waited for, with exit code 0", async () => {
  const { exitCode, seconds } = await follow({ logs: [...atOnce(started, stillStarting, complete), [1, startedLate]] })
  assert.equal(exitCode, 0)
  assert.ok(seconds >= 1, `it took ${seconds} seconds`)
})

test("a module still starting once the timeout has passed is named, with the errors so far and exit code 1", async () => {
  const { exitCode, said } = await follow({ logs: atOnce(started, unboundKey, stillStarting, complete) })
  assert.equal(exitCode, 1)
  assert.match(said, /loaded the config, but clipboard was still starting after 10 seconds/)
  assert.match(said, /rest of the config is running/)
  assert.ok(said.includes(unboundKey.message))
})

test("a Hammerspoon 2 that never answers is given up on after one call, and is not reloaded", async () => {
  const { exitCode, said, seconds, reloaded } = await follow({ hangs: () => true })
  assert.equal(exitCode, 1)
  assert.equal(said, "Could not reach Hammerspoon 2.\nno answer within 2000 ms")
  assert.equal(seconds, 2)
  assert.equal(reloaded, false)
})

test("no call outlasts the timeout", async () => {
  const { seconds } = await follow({ hangs: () => true, timeoutSeconds: 0.3 })
  assert.equal(seconds, 0.3)
})

for (const [call, throws, reason] of [
  ["the first call", 1, "Hammerspoon 2 reported an error."],
  ["the request to reload", 2, "Could not ask Hammerspoon 2 to reload."],
]) {
  test(`a JavaScript error from ${call} is shown, with exit code 1`, async () => {
    const { exitCode, said, reloaded } = await follow({ throws })
    assert.equal(exitCode, 1)
    assert.equal(said, `${reason}\n${thrown.trim()}`)
    assert.equal(reloaded, false)
  })
}

test("a call that fails while the console is read does not end the wait", async () => {
  const { exitCode } = await follow({ throws: 3, logs: atOnce(started, complete) })
  assert.equal(exitCode, 0)
})

test("a last call that the timeout cuts short does not hide an error from the call before it", async () => {
  const { exitCode, said } = await follow({ throws: 3, hangs: (call) => call > 3, timeoutSeconds: 1 })
  assert.equal(exitCode, 1)
  assert.equal(said, `Hammerspoon 2 did not finish loading the config within 1 seconds.\n${thrown.trim()}`)
})

test("a last call that the timeout cuts short adds nothing to an unfinished load", async () => {
  const { said } = await follow({ logs: atOnce(started), hangs: (call) => call > 3, timeoutSeconds: 1 })
  assert.equal(said, "Hammerspoon 2 did not finish loading the config within 1 seconds.")
})

test("a reload that relaunches Hammerspoon 2 is followed in its new console, however long the old one was", async () => {
  const earlier = [started, ...Array(50).fill(message("info", "something")), complete]
  const loaded = await follow({ relaunches: true, earlier, logs: atOnce(started, complete) })
  assert.equal(loaded.exitCode, 0)
  assert.ok(loaded.seconds >= 1 && loaded.seconds < 2, `it took ${loaded.seconds} seconds`)

  const broken = await follow({ relaunches: true, earlier, logs: atOnce(started, exception, failed) })
  assert.equal(broken.exitCode, 1)
  assert.equal(broken.said, `Hammerspoon 2 failed to load the config.\n${exception.message}`)
})
