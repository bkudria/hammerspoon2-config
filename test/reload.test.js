"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { pathToFileURL } = require("node:url")

// Answers as hs2 would after a reload of a config that got as far as given, or never answers, or reports a JavaScript
// error as hs2 does: in color, on standard output, with status 65.
// It notes that it was called, so a test can tell whether Hammerspoon 2 would have been reached.
const standInHs2 = `#!/bin/sh
read -r asked
touch "$HS2_CALLED"
[ -n "$HS2_HANGS" ] && exec sleep 30
[ -n "$HS2_THROWS" ] && { printf '\\033[31mError: Deliberate failure\\033[0m\\n'; echo 'On standard error' >&2; exit 65; }
case "$asked" in
  *startupReport*) cat "$HS2_LOAD" ;;
  *'consoleHistory()'*) echo '[100, 0]' ;;
esac
`

function reload(t, args, { load = {}, hangs = false, throws = false } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "reload-test-")))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const called = path.join(dir, "hs2-was-called")
  const loadFile = path.join(dir, "load.json")
  fs.writeFileSync(path.join(dir, "hs2"), standInHs2, { mode: 0o755 })
  fs.writeFileSync(loadFile, JSON.stringify(load))

  const script = path.join(__dirname, "..", "scripts", "reload.js")
  const began = Date.now()
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${dir}${path.delimiter}${process.env.PATH}`,
      HS2_CALLED: called,
      HS2_LOAD: loadFile,
      HS2_HANGS: hangs ? "yes" : "",
      HS2_THROWS: throws ? "yes" : "",
    },
    timeout: 5000,
  })
  return { status, stdout, stderr, ms: Date.now() - began, askedHammerspoon: fs.existsSync(called) }
}

const started = { status: "started", problems: 0 }
const unboundKey = "Could not bind Hyper f25 (Open Chrome)"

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
  const { status, stdout, stderr } = reload(t, [], { load: { report: started, errors: [] } })

  assert.equal(status, 0)
  assert.equal(stdout, "Hammerspoon 2 loaded the config.\n")
  assert.equal(stderr, "")
})

test("a load with errors is reported on standard error, with status 3", (t) => {
  const { status, stdout, stderr } = reload(t, [], { load: { report: started, errors: [unboundKey] } })

  assert.equal(status, 3)
  assert.equal(stdout, "")
  assert.ok(stderr.includes(unboundKey))
})

test("a stack trace of a failed load is shown with places in the TypeScript", (t) => {
  const file = path.join(__dirname, "..", "out", "config.js")
  const line =
    fs
      .readFileSync(file, "utf8")
      .split("\n")
      .findIndex((text) => text.startsWith("function start(")) + 1
  const frame = `start@${pathToFileURL(file)}:${line + 1}:1`
  const { status, stderr } = reload(t, [], {
    load: { report: { status: "failed" }, errors: [`Stack trace: ${frame}`] },
  })

  assert.equal(status, 1)
  assert.ok(stderr.includes(`${frame} (config.ts:`), stderr)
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
