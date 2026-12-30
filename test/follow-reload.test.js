"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const vm = require("node:vm")
const { reportStartup, startModules } = require("../out/src/startup")
const { followReload } = require("../scripts/follow-reload")
const { createTestClock } = require("./support/test-clock")

const message = (level, text) => ({ level, message: text })

const exception = message("error", "JavaScript Exception: Error: Deliberate failure")
const trace = message("error", "Stack trace: @file:///Users/someone/.config/Hammerspoon2/out/config.js:4:16")
const unboundKey = message("error", "Could not bind Hyper f25 (Open Chrome)")
const failedLate = message("error", "clipboard failed to start after 48213 µs: Error: Deliberate failure")

const report = (startupReport) => ({ startupReport })
const startedWith = (problems) => report({ status: "started", problems })
const started = startedWith(0)
const failed = report({ status: "failed" })
const stillStarting = (...modules) => report({ status: "starting", modules })

const callSeconds = 0.05
const thrown = "Error: Deliberate failure\nOn standard error\n"

// Follows a reload of a Hammerspoon 2 that evaluates the lines it is asked, on a clock that only the calls and the
// waits move. Its globals and its console hold what an earlier load left. Each thing that happens does so once its
// seconds have passed since the reload was asked for: the config publishes a report, or a message is logged, which
// the console holds only from the call after the first that could have seen it, as messages reach it late. The reload
// itself comes after reloadSeconds, and starts with new globals. A call that hangs is one it never answers. With
// relaunches, a reload starts the app anew after a second in which it can't be reached: its console is then empty, and
// counts from the start again.
async function follow({
  earlier = [started],
  happens = [],
  reloadSeconds = 0,
  timeoutSeconds = 10,
  hangs,
  throws,
  relaunches = false,
}) {
  const clock = createTestClock()
  let console = []
  let sequence = 0
  const onTheWay = []
  let reloaded = false

  const hs = {
    appinfo: { pid: 100 },
    consoleHistory: ({ since = 0 } = {}) => console.filter((logged) => logged.sequence > since),
    timer: { doAfter: (seconds, action) => action() },
    reload: () => {
      const downSeconds = relaunches ? 1 : 0
      reachableAt = clock.now() + downSeconds * 1000
      schedule(reloadSeconds, () => {
        reloaded = true
        globals = vm.createContext({ hs })
        if (!relaunches) return
        hs.appinfo.pid += 1
        console = []
        sequence = 0
      })
      for (const [seconds, event] of happens) schedule(downSeconds + seconds, () => take(event))
    },
  }
  let globals = vm.createContext({ hs })
  const take = (event) => {
    if ("startupReport" in event) globals.startupReport = event.startupReport
    else onTheWay.push(event)
  }
  const deliver = () => {
    for (const logged of onTheWay.splice(0)) console.push({ ...logged, sequence: (sequence += 1) })
  }
  earlier.forEach(take)
  deliver()

  let reachableAt = 0
  let ahead = []
  const schedule = (seconds, action) => ahead.push({ at: clock.now() + seconds * 1000, action })
  const catchUp = () => {
    const due = ahead.filter(({ at }) => at <= clock.now()).toSorted((one, other) => one.at - other.at)
    ahead = ahead.filter(({ at }) => at > clock.now())
    for (const { action } of due) action()
  }

  let calls = 0
  const ask = (line, timeoutMs) => {
    calls += 1
    if (hangs?.(calls)) {
      clock.passWithTimersLate(timeoutMs / 1000)
      return { ok: false, timedOut: true, detail: `no answer within ${timeoutMs} ms` }
    }
    clock.passWithTimersLate(callSeconds)
    if (reachableAt > clock.now()) return { ok: false, detail: "no connection" }
    catchUp()
    if (throws === calls) return { ok: false, threw: true, detail: thrown }
    const answer = JSON.stringify(vm.runInContext(line, globals)) ?? ""
    deliver()
    return { ok: true, answer }
  }
  const wait = async (ms) => clock.passWithTimersLate(ms / 1000)

  const { exitCode, message: said } = await followReload({ ask, now: clock.now, wait, timeoutSeconds })
  return { exitCode, said, seconds: clock.now() / 1000, reloaded }
}

const atOnce = (...events) => events.map((event) => [0, event])

test("a load that completes has exit code 0, and what an earlier load left is not taken for its own", async () => {
  const { exitCode, said, reloaded } = await follow({
    earlier: [exception, failed],
    happens: atOnce(started),
  })
  assert.equal(exitCode, 0)
  assert.equal(said, "Hammerspoon 2 loaded the config.")
  assert.equal(reloaded, true)
})

test("a report that the config from before the reload still publishes is not taken for the new one", async () => {
  const { exitCode, said } = await follow({
    earlier: [stillStarting("clipboard")],
    reloadSeconds: 1,
    happens: [
      [0.5, started],
      [2, exception],
      [2, failed],
    ],
  })
  assert.equal(exitCode, 1)
  assert.match(said, /failed to load the config/)
})

test("a load that takes a while is waited for", async () => {
  const { exitCode, seconds } = await follow({ happens: [[3, started]] })
  assert.equal(exitCode, 0)
  assert.ok(seconds >= 3 && seconds < 4, `it took ${seconds} seconds`)
})

test("a load that fails is reported with its errors, with exit code 1", async () => {
  const { exitCode, said } = await follow({ happens: atOnce(exception, trace, failed) })
  assert.equal(exitCode, 1)
  assert.equal(said, `Hammerspoon 2 failed to load the config.\n${exception.message}\n${trace.message}`)
})

test("a load that completes with errors is reported with them and no other messages, with exit code 3", async () => {
  const { exitCode, said } = await follow({
    happens: atOnce(message("javascript", "Started clock in 213 µs"), unboundKey, exception, started),
  })
  assert.equal(exitCode, 3)
  assert.equal(said, `Hammerspoon 2 loaded the config with errors.\n${unboundKey.message}\n${exception.message}`)
})

test("a load that does not end is given up on once the timeout has passed", async () => {
  const { exitCode, said, seconds } = await follow({ timeoutSeconds: 10 })
  assert.equal(exitCode, 1)
  assert.equal(said, "Hammerspoon 2 did not finish loading the config within 10 seconds.")
  assert.ok(seconds >= 10 && seconds < 10.1, `it took ${seconds} seconds`)
})

test("a load that does not end is given up on with the errors that it logged", async () => {
  const { exitCode, said } = await follow({ happens: atOnce(exception) })
  assert.equal(exitCode, 1)
  assert.ok(said.includes(exception.message))
})

test("a module that fails to start after the load completed is waited for and reported, with exit code 3", async () => {
  const { exitCode, said } = await follow({
    happens: [...atOnce(stillStarting("clipboard")), [1, failedLate], [1, started]],
  })
  assert.equal(exitCode, 3)
  assert.ok(said.includes(failedLate.message))
})

test("a module that starts after the load completed is waited for, with exit code 0", async () => {
  const { exitCode, seconds } = await follow({ happens: [...atOnce(stillStarting("clipboard")), [1, started]] })
  assert.equal(exitCode, 0)
  assert.ok(seconds >= 1, `it took ${seconds} seconds`)
})

test("a module still starting once the timeout has passed is named, with the errors so far and exit code 1", async () => {
  const { exitCode, said } = await follow({ happens: atOnce(unboundKey, stillStarting("clipboard", "deck")) })
  assert.equal(exitCode, 1)
  assert.match(said, /loaded the config, but clipboard, deck was still starting after 10 seconds/)
  assert.match(said, /rest of the config is running/)
  assert.ok(said.includes(unboundKey.message))
})

test("the reports that the config itself publishes are understood", async () => {
  const published = []
  const starts = startModules({ clock: () => {}, clipboard: () => Promise.resolve() }, () => 0)
  reportStartup([], starts, {
    publish: (startupReport) => published.push(report(startupReport)),
    log: () => {},
    error: () => {},
    alarm: () => {},
  })
  await starts[1].finished

  const [first, last] = published
  assert.match((await follow({ happens: atOnce(first) })).said, /clipboard was still starting/)
  assert.equal((await follow({ happens: [...atOnce(first), [1, last]] })).exitCode, 0)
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

test("a call that fails while the load is followed does not end the wait", async () => {
  const { exitCode } = await follow({ throws: 3, happens: atOnce(started) })
  assert.equal(exitCode, 0)
})

test("a load that has ended is reported even when the errors can't be read once more", async () => {
  const { exitCode, said } = await follow({ throws: 4, happens: atOnce(started) })
  assert.equal(exitCode, 0)
  assert.equal(said, "Hammerspoon 2 loaded the config.")
})

test("a failure whose error could not be read still has exit code 3, and the console is pointed to", async () => {
  const { exitCode, said } = await follow({ throws: 4, happens: atOnce(failedLate, startedWith(1)) })
  assert.equal(exitCode, 3)
  assert.equal(said, "Hammerspoon 2 loaded the config with errors.\nThe console holds errors that could not be read.")
})

test("errors that were read are shown when others could not be", async () => {
  const { exitCode, said } = await follow({
    throws: 5,
    happens: [...atOnce(unboundKey, stillStarting("clipboard")), [0.3, failedLate], [0.3, startedWith(2)]],
  })
  assert.equal(exitCode, 3)
  assert.equal(
    said,
    `Hammerspoon 2 loaded the config with errors.\n${unboundKey.message}\nThe console holds errors that could not be read.`,
  )
})

test("a last call that the timeout cuts short does not hide an error from the call before it", async () => {
  const { exitCode, said } = await follow({ throws: 3, hangs: (call) => call > 3, timeoutSeconds: 1 })
  assert.equal(exitCode, 1)
  assert.equal(said, `Hammerspoon 2 did not finish loading the config within 1 seconds.\n${thrown.trim()}`)
})

test("a last call that the timeout cuts short adds nothing to an unfinished load", async () => {
  const { said } = await follow({ hangs: (call) => call > 3, timeoutSeconds: 1 })
  assert.equal(said, "Hammerspoon 2 did not finish loading the config within 1 seconds.")
})

test("a reload that relaunches Hammerspoon 2 is followed in its new console, however long the old one was", async () => {
  const earlier = [...Array(50).fill(message("info", "something")), started]
  const loaded = await follow({ relaunches: true, earlier, happens: atOnce(started) })
  assert.equal(loaded.exitCode, 0)
  assert.ok(loaded.seconds >= 1 && loaded.seconds < 2, `it took ${loaded.seconds} seconds`)

  const broken = await follow({ relaunches: true, earlier, happens: atOnce(exception, failed) })
  assert.equal(broken.exitCode, 1)
  assert.equal(broken.said, `Hammerspoon 2 failed to load the config.\n${exception.message}`)
})
