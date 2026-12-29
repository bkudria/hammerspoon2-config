"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

// Answers as hs2 would after a reload that left the given console history, or never answers, or reports a JavaScript
// error as hs2 does: in color, on standard output, with status 65.
// It notes that it was called, so a test can tell whether Hammerspoon 2 would have been reached.
const standInHs2 = `#!/bin/sh
read -r asked
touch "$HS2_CALLED"
[ -n "$HS2_HANGS" ] && exec sleep 30
[ -n "$HS2_THROWS" ] && { printf '\\033[31mError: Deliberate failure\\033[0m\\n'; echo 'On standard error' >&2; exit 65; }
case "$asked" in
  *'consoleHistory({since'*) cat "$HS2_HISTORY" ;;
  *'consoleHistory()'*) echo '[100, 0]' ;;
esac
`

function reload(t, args, { history = [], hangs = false, throws = false } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "reload-test-")))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const called = path.join(dir, "hs2-was-called")
  const historyFile = path.join(dir, "history.json")
  fs.writeFileSync(path.join(dir, "hs2"), standInHs2, { mode: 0o755 })
  fs.writeFileSync(historyFile, JSON.stringify(history))

  const script = path.join(__dirname, "..", "scripts", "reload.js")
  const began = Date.now()
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${dir}${path.delimiter}${process.env.PATH}`,
      HS2_CALLED: called,
      HS2_HISTORY: historyFile,
      HS2_HANGS: hangs ? "yes" : "",
      HS2_THROWS: throws ? "yes" : "",
    },
    timeout: 5000,
  })
  return { status, stdout, stderr, ms: Date.now() - began, askedHammerspoon: fs.existsSync(called) }
}

const message = (level, text) => ({ level, message: text })

const started = message("debug", "Loading user config from: file:///Users/someone/.config/Hammerspoon2/init.js...")
const complete = message("debug", "User config complete")
const unboundKey = message("error", "Could not bind Hyper f25 (Open Chrome)")

for (const flag of ["--help", "-h"]) {
  test(`${flag} says how the command is used and what its exit statuses mean`, (t) => {
    const { status, stdout, askedHammerspoon } = reload(t, [flag])

    assert.equal(status, 0)
    assert.match(stdout, /^Usage: /)
    assert.match(stdout, /npm run reload/)
    assert.match(stdout, /--timeout <seconds>/)
    assert.match(stdout, /Exit status:\n +0 .*\n +1 /)
    assert.match(stdout, /\n +3 /)
    assert.equal(askedHammerspoon, false)
  })
}

test("an argument it does not know is refused, and nothing is reloaded", (t) => {
  const { status, stderr, askedHammerspoon } = reload(t, ["--hlep"])

  assert.equal(status, 2)
  assert.match(stderr, /--hlep/)
  assert.match(stderr, /--help/)
  assert.equal(askedHammerspoon, false)
})

for (const seconds of [[], ["soon"], ["0"], ["-1"]]) {
  test(`--timeout ${seconds.join("") || "with nothing after it"} is refused, and nothing is reloaded`, (t) => {
    const { status, stderr, askedHammerspoon } = reload(t, ["--timeout", ...seconds])

    assert.equal(status, 2)
    assert.match(stderr, /--timeout needs a number of seconds/)
    assert.equal(askedHammerspoon, false)
  })
}

test("a load that completes is reported on standard output, with status 0", (t) => {
  const { status, stdout, stderr } = reload(t, [], { history: [started, complete] })

  assert.equal(status, 0)
  assert.equal(stdout, "Hammerspoon 2 loaded the config.\n")
  assert.equal(stderr, "")
})

test("a load with errors is reported on standard error, with status 3", (t) => {
  const { status, stdout, stderr } = reload(t, [], { history: [started, unboundKey, complete] })

  assert.equal(status, 3)
  assert.equal(stdout, "")
  assert.ok(stderr.includes(unboundKey.message))
})

test("an hs2 that never answers is stopped once the timeout has passed, with status 1", (t) => {
  const { status, stderr, ms } = reload(t, ["--timeout", "0.3"], { hangs: true })

  assert.equal(status, 1)
  assert.match(stderr, /Could not reach Hammerspoon 2/)
  assert.match(stderr, /hs2 gave no answer/)
  assert.ok(ms < 2000, `it took ${ms} ms`)
})

test("a JavaScript error is told from an hs2 that can't be reached, and shown without its color", (t) => {
  const { status, stderr } = reload(t, [], { throws: true })

  assert.equal(status, 1)
  assert.equal(stderr, "Hammerspoon 2 reported an error.\nError: Deliberate failure\nOn standard error\n")
})
