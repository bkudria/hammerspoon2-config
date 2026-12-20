'use strict'

const { spawnSync } = require('node:child_process')
const { setTimeout: sleep } = require('node:timers/promises')
const { loadOutcome } = require('./load-outcome')

const TIMEOUT_MS = 10_000
const POLL_MS = 200

const HELP = `Usage: npm run reload
       node scripts/reload.js [--help]

Reloads the running Hammerspoon 2, waits for it to load the config, and
reports whether the load succeeded.

"npm run reload" builds first, and reloads only if the build passed. Run on
its own, this script reloads whatever is in out/.

What it does:
  1. Notes where Hammerspoon 2's console history stands.
  2. Asks Hammerspoon 2 to reload. The reload starts from a timer, because a
     plain hs.reload() ends the runtime before hs2 gets its answer.
  3. Reads the console messages logged since, every ${POLL_MS / 1000} seconds, until the
     load has ended or ${TIMEOUT_MS / 1000} seconds have passed.

Output:
  After a good load, one line on standard output.
  After a failed load, the errors that Hammerspoon 2 logged, on standard
  error: the exception and its stack trace. A stack trace gives positions in
  the compiled files under out/, and for a required file the line is one too
  high.

Exit status:
  0  The config loaded.
  1  The config failed to load, the load didn't end in time, or Hammerspoon 2
     couldn't be reached.
  2  An argument wasn't understood.

Needs:
  hs2, Hammerspoon 2's command-line tool, on the PATH. In the Hammerspoon 2
  console, hs.ipc.installBinary() installs it.
  A config that has called hs.ipc.start(). init.js calls it first, so that
  hs2 still connects after the compiled config has failed to load.

Limits:
  It knows a load by the wording of Hammerspoon 2's own console messages:
  "Loading user config from", "User config complete" and "User config failed
  to load", as version 2.0.0-rc.1 writes them. If a later version words them
  differently, it waits the ${TIMEOUT_MS / 1000} seconds and says that the load didn't finish.

Options:
  -h, --help  Show this help, and reload nothing.
`

function usageError(argument) {
  console.error(`reload: unknown argument "${argument}"`)
  console.error('Run it with --help to see how it is used.')
  process.exit(2)
}

// hs2 evaluates its input a line at a time, so each call sends one line.
function hs2(javascript) {
  const { status, stdout, stderr, error } = spawnSync('hs2', ['--no-prompt'], {
    input: `${javascript}\n`,
    encoding: 'utf8',
  })
  if (error) return { ok: false, stderr: error.message }
  return { ok: status === 0, stdout, stderr }
}

function giveUp(reason, detail) {
  console.error(reason)
  if (detail) console.error(detail.trim())
  process.exit(1)
}

async function main() {
  const last = hs2('hs.consoleHistory().at(-1)?.sequence ?? 0')
  if (!last.ok) giveUp('Could not reach Hammerspoon 2.', last.stderr)
  const since = Number(last.stdout)

  // hs.reload() ends the runtime before hs2 gets its answer, so a timer starts it.
  const request = hs2('void hs.timer.doAfter(0.1, () => hs.reload())')
  if (!request.ok) giveUp('Could not ask Hammerspoon 2 to reload.', request.stderr)

  const deadline = Date.now() + TIMEOUT_MS
  let history
  let outcome = { status: 'loading' }
  while (outcome.status === 'loading' && Date.now() < deadline) {
    await sleep(POLL_MS)
    history = hs2(`hs.consoleHistory({since: ${since}})`)
    if (history.ok) outcome = loadOutcome(JSON.parse(history.stdout))
  }

  if (outcome.status === 'loaded') {
    console.log('Hammerspoon 2 loaded the config.')
  } else if (outcome.status === 'failed') {
    giveUp('Hammerspoon 2 failed to load the config.', outcome.errors.join('\n'))
  } else {
    giveUp(
      `Hammerspoon 2 did not finish loading the config within ${TIMEOUT_MS / 1000} seconds.`,
      history.ok ? '' : history.stderr,
    )
  }
}

const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(HELP)
} else if (args.length > 0) {
  usageError(args[0])
} else {
  main()
}
