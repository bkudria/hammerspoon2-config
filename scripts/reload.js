"use strict"

const { spawnSync } = require("node:child_process")
const { setTimeout: sleep } = require("node:timers/promises")
const { loadOutcome } = require("./load-outcome")

const DEFAULT_TIMEOUT_SECONDS = 10
const CALL_TIMEOUT_MS = 2_000
const POLL_MS = 200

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
     load has ended or the timeout has passed.

A load has one of three ends:
  It completed, and no error was logged while it ran.
  It completed with errors: the config ran to its end, and something logged an
  error on the way. The config reports this way a module that failed to start
  and a Hyper key that it couldn't bind. The rest of the config is running.
  It failed: the config threw, and Hammerspoon 2 stopped loading it there.

Output:
  After a load without errors, one line on standard output.
  After a load with errors, those errors on standard error.
  After a failed load, the errors that Hammerspoon 2 logged, on standard
  error: the exception and its stack trace. A stack trace gives positions in
  the compiled files under out/, and for a required file the line is one too
  high.

Exit status:
  0  The config loaded without errors.
  1  The config failed to load, the load didn't end in time, or Hammerspoon 2
     couldn't be reached.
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
  It counts as an error of the load every message that the console holds at
  the level "error" between the load's start and its end, whatever logged it.
  An error logged after "User config complete" is not counted.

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
    if (error?.code === "ETIMEDOUT")
      return { ok: false, stderr: `hs2 gave no answer within ${timeout / 1000} seconds.` }
    if (error) return { ok: false, stderr: error.message }
    return { ok: status === 0, stdout, stderr }
  }

  const last = hs2("hs.consoleHistory().at(-1)?.sequence ?? 0")
  if (!last.ok) giveUp("Could not reach Hammerspoon 2.", last.stderr)
  const since = Number(last.stdout)

  // hs.reload() ends the runtime before hs2 gets its answer, so a timer starts it.
  const request = hs2("void hs.timer.doAfter(0.1, () => hs.reload())")
  if (!request.ok) giveUp("Could not ask Hammerspoon 2 to reload.", request.stderr)

  let history
  let outcome = { status: "loading" }
  while (outcome.status === "loading" && timeLeft() > 0) {
    await sleep(Math.min(POLL_MS, timeLeft()))
    if (timeLeft() <= 0) break

    history = hs2(`hs.consoleHistory({since: ${since}})`)
    if (history.ok) outcome = loadOutcome(JSON.parse(history.stdout))
  }

  if (outcome.status === "loaded") {
    console.log("Hammerspoon 2 loaded the config.")
  } else if (outcome.status === "loadedWithErrors") {
    console.error("Hammerspoon 2 loaded the config with errors.")
    console.error(outcome.errors.join("\n"))
    process.exit(3)
  } else if (outcome.status === "failed") {
    giveUp("Hammerspoon 2 failed to load the config.", outcome.errors.join("\n"))
  } else {
    giveUp(
      `Hammerspoon 2 did not finish loading the config within ${timeoutSeconds} seconds.`,
      history && !history.ok ? history.stderr : "",
    )
  }
}

const { help, timeoutSeconds } = parse(process.argv.slice(2))
if (help) process.stdout.write(HELP)
else void main(timeoutSeconds)
