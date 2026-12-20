'use strict'

const { spawnSync } = require('node:child_process')
const { setTimeout: sleep } = require('node:timers/promises')
const { loadOutcome } = require('./load-outcome')

const TIMEOUT_MS = 10_000
const POLL_MS = 200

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

main()
