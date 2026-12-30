"use strict"

const CALL_TIMEOUT_MS = 2_000
const POLL_MS = 200
const LATE_MESSAGES_MS = 100

const done = (message) => ({ exitCode: 0, message })

function problem(exitCode, reason, detail = "") {
  return { exitCode, message: [reason, detail.trim()].filter(Boolean).join("\n") }
}

const givenUp = (timeoutSeconds) => `Hammerspoon 2 did not finish loading the config within ${timeoutSeconds} seconds.`

const stillStarting = (modules, timeoutSeconds) =>
  `Hammerspoon 2 loaded the config, but ${modules.join(", ")} was still starting after ${timeoutSeconds} seconds. The rest of the config is running.`

// Each problem of a start logs an error, so with fewer errors than problems some were not read
function startedResult(problems, errors) {
  if (problems === 0 && errors.length === 0) return done("Hammerspoon 2 loaded the config.")
  const unread = errors.length < problems ? ["The console holds errors that could not be read."] : []
  return problem(3, "Hammerspoon 2 loaded the config with errors.", [...errors, ...unread].join("\n"))
}

function result({ report, errors }, timeoutSeconds, lastFailure = "") {
  const logged = errors.join("\n")
  switch (report?.status) {
    case "started":
      return startedResult(report.problems, errors)
    case "failed":
      return problem(1, "Hammerspoon 2 failed to load the config.", logged)
    case "starting":
      return problem(1, stillStarting(report.modules, timeoutSeconds), `${logged}\n${lastFailure}`)
    default:
      return problem(1, givenUp(timeoutSeconds), `${logged}\n${lastFailure}`)
  }
}

const hasEnded = ({ report }) => report?.status === "started" || report?.status === "failed"

// Reads how far the load has come until it has ended or no time is left. Gives the last that it read, and what the last
// read that wasn't cut short said if it failed.
async function followLoad(read, wait, timeLeft) {
  let latest
  let load = { report: null, errors: [] }
  while (!hasEnded(load) && timeLeft() > 0) {
    await wait(Math.min(POLL_MS, timeLeft()))
    if (timeLeft() <= 0) break

    const reply = read()
    // The deadline ended this call, so what the one before it said still stands
    if (reply.cutShort && latest) break
    latest = reply
    if (reply.ok) load = JSON.parse(reply.answer)
  }
  if (hasEnded(load)) load = { ...load, errors: await lateErrors(load, read, wait) }
  return { load, lastFailure: latest?.detail }
}

// A message reaches the console's history only some time after it was logged, so the read that saw the load end can have
// missed its last errors
async function lateErrors({ errors }, read, wait) {
  await wait(LATE_MESSAGES_MS)
  const reply = read()
  return reply.ok ? JSON.parse(reply.answer).errors : errors
}

// Reloads Hammerspoon 2 and follows the load until it has ended or the timeout has passed. Resolves to the exit code and
// the message that say how it went. How far the load has come, and how many keys and modules failed, is what the config
// publishes as startupReport. The errors are those that the console holds.
//
// ask(line, timeoutMs) has Hammerspoon 2 evaluate one line of JavaScript, since hs2 evaluates its input a line at a
// time. It gives { ok: true, answer }, or { ok: false, detail } with timedOut when no answer came in time, and threw
// when the line threw an error. now() and wait(ms) are the clock.
async function followReload({ ask, now, wait, timeoutSeconds }) {
  const deadline = now() + timeoutSeconds * 1000
  const timeLeft = () => deadline - now()

  const call = (line) => {
    const timeoutMs = Math.max(1, Math.ceil(Math.min(CALL_TIMEOUT_MS, timeLeft())))
    const reply = ask(line, timeoutMs)
    return { ...reply, cutShort: Boolean(reply.timedOut) && timeoutMs < CALL_TIMEOUT_MS }
  }

  const last = call("[hs.appinfo.pid, hs.consoleHistory().at(-1)?.sequence ?? 0]")
  if (!last.ok) {
    return problem(1, last.threw ? "Hammerspoon 2 reported an error." : "Could not reach Hammerspoon 2.", last.detail)
  }
  const [pid, sequence] = JSON.parse(last.answer)

  // hs.reload() ends the runtime before hs2 gets its answer, so a timer starts it. Until then the old config can still
  // publish a report. The mark tells it from the new one, whose globals start afresh.
  const request = call("void (globalThis.isReloading = true, hs.timer.doAfter(0.1, () => hs.reload()))")
  if (!request.ok) return problem(1, "Could not ask Hammerspoon 2 to reload.", request.detail)

  // With "Relaunch on reload" on, the load is another process's, whose console starts anew
  const since = `hs.appinfo.pid === ${pid} ? ${sequence} : 0`
  const errors = `hs.consoleHistory({since: ${since}}).filter(({level}) => level === "error").map(({message}) => message)`
  const progress = `({report: globalThis.isReloading ? null : globalThis.startupReport ?? null, errors: ${errors}})`

  const { load, lastFailure } = await followLoad(() => call(progress), wait, timeLeft)
  return result(load, timeoutSeconds, lastFailure)
}

module.exports = { followReload, CALL_TIMEOUT_MS, POLL_MS }
