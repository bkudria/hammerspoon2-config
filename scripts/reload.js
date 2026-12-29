"use strict"

const { spawnSync } = require("node:child_process")
const { setTimeout: sleep } = require("node:timers/promises")
const { stripVTControlCharacters } = require("node:util")
const { loadOutcome } = require("./load-outcome")

const DEFAULT_TIMEOUT_SECONDS = 10
const CALL_TIMEOUT_MS = 2_000
const POLL_MS = 200
const JAVASCRIPT_ERROR_STATUS = 65

const HELP = `Usage: npm run reload [-- --timeout <seconds>]
       node scripts/reload.js [--timeout <seconds>] [--help]

Reloads the running Hammerspoon 2, waits for it to load the config, and
reports how the load went.

"npm run reload" builds first, and reloads only if the build passed. Run on
its own, this script reloads whatever is in out/.

What it does:
  1. Notes where Hammerspoon 2's console history stands.
  2. Asks Hammerspoon 2 to reload. The reload starts from a timer, because a
     plain hs.reload() ends the runtime before hs2 gets its answer.
  3. Reads the console messages logged since, every ${POLL_MS / 1000} seconds, until the
     load has ended, and every module that was still starting then has
     finished, or the timeout has passed.

A load has one of three ends:
  It completed, and no error was logged before its last module had started.
  It completed with errors: the config ran to its end, and something logged an
  error before the last module had finished starting. The config reports this way a module that failed to start
  and a Hyper key that it couldn't bind. The rest of the config is running.
  It failed: the config threw, and Hammerspoon 2 stopped loading it there.

Output:
  After a load without errors, one line on standard output.
  After a load with errors, those errors on standard error.
  After a failed load, the errors that Hammerspoon 2 logged, on standard
  error: the exception and its stack trace. A stack trace gives positions in
  the compiled files under out/, and for a required file the line is one too
  high.
  When a module is still starting at the timeout, its name and the errors
  logged so far, on standard error. The rest of the config is running.
  When hs2 fails, what it wrote, on standard error and without color. If the
  timeout cuts the last call short, what the call before it wrote is shown.

Exit status:
  0  The config loaded without errors.
  1  The config failed to load, the load didn't end in time, a module was
     still starting when the time was up, or Hammerspoon 2 couldn't be reached
     or reported an error.
  2  An argument wasn't understood.
  3  The config loaded with errors.

Needs:
  hs2, Hammerspoon 2's command-line tool, on the PATH. In the Hammerspoon 2
  console, hs.ipc.installBinary() installs it.
  A config that has called hs.ipc.start(). init.js calls it first, so that
  hs2 still connects after the compiled config has failed to load.

Limits:
  It knows a load by the wording of Hammerspoon 2's own console messages:
  "Loading user config from", "User config complete" and "User config failed
  to load", as version 2.0.1 writes them. If a later version words them
  differently, it waits out the timeout and says that the load didn't finish.
  It knows a module that is still starting by the config's own messages, which
  src/startup.ts writes: "Still starting <name>", and later "Started <name> in"
  or "<name> failed to start after".
  It counts as an error of the load every message that the console holds at
  the level "error" from the load's start until its last module has finished
  starting, whatever logged it. A later error is not counted.

Options:
  --timeout <seconds>  How long the whole run may take, from the first call
                       of hs2 to the end of the load. ${DEFAULT_TIMEOUT_SECONDS} when left out. A
                       single call of hs2 is given up on after ${CALL_TIMEOUT_MS / 1000} seconds, or
                       when the timeout has passed, and the next one is made.
  -h, --help           Show this help, and reload nothing.
`

function usageError(problem) {
  console.error(`reload: ${problem}`)
  console.error("Run it with --help to see how it is used.")
  process.exit(2)
}

function parse(args) {
  const options = { help: false, timeoutSeconds: DEFAULT_TIMEOUT_SECONDS }
  const rest = [...args]

  while (rest.length > 0) {
    const argument = rest.shift()
    if (argument === "--help" || argument === "-h") {
      options.help = true
    } else if (argument === "--timeout") {
      const given = rest.shift()
      const seconds = Number(given)
      if (given === undefined || !Number.isFinite(seconds) || seconds <= 0) {
        usageError(
          `--timeout needs a number of seconds above 0, and got ${given === undefined ? "nothing" : `"${given}"`}`,
        )
      }
      options.timeoutSeconds = seconds
    } else {
      usageError(`unknown argument "${argument}"`)
    }
  }
  return options
}

function giveUp(reason, detail) {
  console.error(reason)
  if (detail) console.error(detail.trim())
  process.exit(1)
}

async function main(timeoutSeconds) {
  const deadline = Date.now() + timeoutSeconds * 1000
  const timeLeft = () => deadline - Date.now()

  // hs2 evaluates its input a line at a time, so each call sends one line.
  function hs2(javascript) {
    // spawnSync takes a timeout of 0 to mean no timeout at all
    const timeout = Math.max(1, Math.ceil(Math.min(CALL_TIMEOUT_MS, timeLeft())))
    const { status, stdout, stderr, error } = spawnSync("hs2", ["--no-prompt"], {
      input: `${javascript}\n`,
      encoding: "utf8",
      timeout,
    })
    if (error?.code === "ETIMEDOUT") {
      return {
        ok: false,
        cutShort: timeout < CALL_TIMEOUT_MS,
        detail: `hs2 gave no answer within ${timeout / 1000} seconds.`,
      }
    }
    if (error) return { ok: false, detail: error.message }
    if (status === 0) return { ok: true, answer: stdout }
    return {
      ok: false,
      threw: status === JAVASCRIPT_ERROR_STATUS,
      // hs2 writes a JavaScript error to standard output
      detail: stripVTControlCharacters(stdout + stderr),
    }
  }

  const last = hs2("hs.consoleHistory().at(-1)?.sequence ?? 0")
  if (!last.ok) giveUp(last.threw ? "Hammerspoon 2 reported an error." : "Could not reach Hammerspoon 2.", last.detail)
  const since = Number(last.answer)

  // hs.reload() ends the runtime before hs2 gets its answer, so a timer starts it.
  const request = hs2("void hs.timer.doAfter(0.1, () => hs.reload())")
  if (!request.ok) giveUp("Could not ask Hammerspoon 2 to reload.", request.detail)

  let history
  let outcome = { status: "loading" }
  while (["loading", "starting"].includes(outcome.status) && timeLeft() > 0) {
    await sleep(Math.min(POLL_MS, timeLeft()))
    if (timeLeft() <= 0) break

    const latest = hs2(`hs.consoleHistory({since: ${since}})`)
    // The deadline ended this call, so what the one before it said still stands
    if (latest.cutShort && history) break
    history = latest
    if (history.ok) outcome = loadOutcome(JSON.parse(history.answer))
  }

  report(outcome, timeoutSeconds, history?.detail ?? "")
}

function report(outcome, timeoutSeconds, lastFailure) {
  switch (outcome.status) {
    case "loaded":
      console.log("Hammerspoon 2 loaded the config.")
      break
    case "loadedWithErrors":
      console.error("Hammerspoon 2 loaded the config with errors.")
      console.error(outcome.errors.join("\n"))
      process.exit(3)
      break
    case "failed":
      giveUp("Hammerspoon 2 failed to load the config.", outcome.errors.join("\n"))
      break
    case "starting":
      giveUp(
        `Hammerspoon 2 loaded the config, but ${outcome.modules.join(", ")} was still starting after ${timeoutSeconds} seconds. The rest of the config is running.`,
        [...outcome.errors, lastFailure].join("\n"),
      )
      break
    default:
      giveUp(`Hammerspoon 2 did not finish loading the config within ${timeoutSeconds} seconds.`, lastFailure)
  }
}

const { help, timeoutSeconds } = parse(process.argv.slice(2))
if (help) process.stdout.write(HELP)
else void main(timeoutSeconds)
