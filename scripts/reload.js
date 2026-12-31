"use strict"

const { spawnSync } = require("node:child_process")
const { setTimeout: sleep } = require("node:timers/promises")
const { stripVTControlCharacters } = require("node:util")
const { CALL_TIMEOUT_MS, followReload, POLL_MS } = require("./follow-reload")
const { withSourcePositions } = require("./source-positions")

const DEFAULT_TIMEOUT_SECONDS = 10
const JAVASCRIPT_ERROR_STATUS = 65

const HELP = `Usage: npm run reload [-- --timeout <seconds>]
       node scripts/reload.js [--timeout <seconds>] [--help]

Reloads the running Hammerspoon 2, waits for it to load the config, and
reports how the load went.

"npm run reload" builds first, and reloads only if the build passed. Run on
its own, this script reloads whatever is in out/.

What it does:
  1. Notes which process Hammerspoon 2 is, and where its console history stands.
  2. Asks Hammerspoon 2 to reload. The reload starts from a timer, because a
     plain hs.reload() ends the runtime before hs2 gets its answer.
  3. Reads how far the new config has come, and the errors logged since, every
     ${POLL_MS / 1000} seconds, until the load has ended, and every module that was still
     starting then has finished, or the timeout has passed.
  4. Reads the errors once more when the load has ended, since a message
     reaches the console a moment after it was logged.

A load has one of three ends:
  It completed, and no error was logged before its last module had started.
  It completed with errors: the config ran to its end, and something logged an
  error before the last module had finished starting. The config logs a module
  that failed to start and a Hyper key that it couldn't bind this way. The rest
  of the config is running.
  It failed: the config threw, and Hammerspoon 2 stopped loading it there.

Output:
  After a load without errors, one line on standard output.
  After a load with errors, those errors on standard error, and a line that
  points to the console when some of them could not be read.
  After a failed load, the errors that Hammerspoon 2 logged, on standard
  error: the exception and its stack trace.
  When a module is still starting at the timeout, its name and the errors
  logged so far, on standard error. The rest of the config is running.
  When the load didn't end in time, that and the errors logged so far, on
  standard error.
  When hs2 fails, what it wrote, on standard error and without color. If the
  timeout cuts the last call short, what the call before it wrote is shown.
  A stack trace, of a failed load or of a module that failed to start, gives
  positions in the compiled files under out/, and for a required file the line
  is one too high. The position in the TypeScript follows in parentheses,
  unless the file has no source map that gives it.

Exit status:
  0  The config loaded without errors.
  1  The config failed to load, the load didn't end in time, a module was
     still starting when the time was up, or Hammerspoon 2 couldn't be reached
     or reported an error.
  2  An argument wasn't understood.
  3  The config loaded with errors, or a key or module failed.

Needs:
  hs2, Hammerspoon 2's command-line tool, on the PATH. In the Hammerspoon 2
  console, hs.ipc.installBinary() installs it.
  A config that has called hs.ipc.start(). init.js calls it first, so that
  hs2 still connects after the compiled config has failed to load.

Limits:
  With "Relaunch on reload" on, in Hammerspoon 2's advanced settings, a reload
  starts the app anew, and has to fit in the same timeout.
  It knows how far a load has come by the global startupReport, which
  src/startup.ts publishes, and init.js for a load that failed. A config that
  publishes none, as when init.js itself can't be read, is waited for until the
  timeout, and then said not to have finished.
  It counts as an error of the load every message that the console holds at
  the level "error" from its first call of hs2 until its last, which comes just
  after it sees that the load has ended, whatever logged it. A later error is
  not counted. A key or module that failed counts even when its error could
  not be read, as startupReport says how many there were.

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

// Has Hammerspoon 2 evaluate a line of JavaScript
function askHs2(line, timeoutMs) {
  const { status, stdout, stderr, error } = spawnSync("hs2", ["--no-prompt"], {
    input: `${line}\n`,
    encoding: "utf8",
    timeout: timeoutMs,
  })
  if (error?.code === "ETIMEDOUT") {
    return { ok: false, timedOut: true, detail: `hs2 gave no answer within ${timeoutMs / 1000} seconds.` }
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

async function main(timeoutSeconds) {
  const { exitCode, message } = await followReload({ ask: askHs2, now: Date.now, wait: sleep, timeoutSeconds })
  if (exitCode === 0) console.log(message)
  else console.error(withSourcePositions(message))
  process.exitCode = exitCode
}

const { help, timeoutSeconds } = parse(process.argv.slice(2))
if (help) process.stdout.write(HELP)
else void main(timeoutSeconds)
