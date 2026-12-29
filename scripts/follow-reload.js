"use strict"

const { loadOutcome } = require("./load-outcome")

const CALL_TIMEOUT_MS = 2_000
const POLL_MS = 200

const done = (message) => ({ exitCode: 0, message })

function problem(exitCode, reason, detail = "") {
  return { exitCode, message: [reason, detail.trim()].filter(Boolean).join("\n") }
}

function result(outcome, timeoutSeconds, lastFailure) {
  switch (outcome.status) {
    case "loaded":
      return done("Hammerspoon 2 loaded the config.")
    case "loadedWithErrors":
      return problem(3, "Hammerspoon 2 loaded the config with errors.", outcome.errors.join("\n"))
    case "failed":
      return problem(1, "Hammerspoon 2 failed to load the config.", outcome.errors.join("\n"))
    case "starting":
      return problem(
        1,
        `Hammerspoon 2 loaded the config, but ${outcome.modules.join(", ")} was still starting after ${timeoutSeconds} seconds. The rest of the config is running.`,
        [...outcome.errors, lastFailure].join("\n"),
      )
    default:
      return problem(
        1,
        `Hammerspoon 2 did not finish loading the config within ${timeoutSeconds} seconds.`,
        lastFailure,
      )
  }
}

// Reloads Hammerspoon 2 and follows its console until the load has ended or the timeout has passed. Resolves to the
// exit code and the message that say how it went.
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
  // With "Relaunch on reload" on, the load is another process's, whose console starts anew
  const since = `hs.appinfo.pid === ${pid} ? ${sequence} : 0`

  // hs.reload() ends the runtime before hs2 gets its answer, so a timer starts it.
  const request = call("void hs.timer.doAfter(0.1, () => hs.reload())")
  if (!request.ok) return problem(1, "Could not ask Hammerspoon 2 to reload.", request.detail)

  let history
  let outcome = { status: "loading" }
  while (["loading", "starting"].includes(outcome.status) && timeLeft() > 0) {
    await wait(Math.min(POLL_MS, timeLeft()))
    if (timeLeft() <= 0) break

    const latest = call(`hs.consoleHistory({since: ${since}})`)
    // The deadline ended this call, so what the one before it said still stands
    if (latest.cutShort && history) break
    history = latest
    if (history.ok) outcome = loadOutcome(JSON.parse(history.answer))
  }

  return result(outcome, timeoutSeconds, history?.detail)
}

module.exports = { followReload, CALL_TIMEOUT_MS, POLL_MS }
