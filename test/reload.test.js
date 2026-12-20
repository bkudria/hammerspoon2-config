'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

// Runs the script with an hs2 that only records that it was called, so no test reaches Hammerspoon 2.
function reload(t, args) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reload-test-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const called = path.join(dir, 'hs2-was-called')
  fs.writeFileSync(path.join(dir, 'hs2'), '#!/bin/sh\ncat >> "$HS2_CALLED"\n', { mode: 0o755 })

  const script = path.join(__dirname, '..', 'scripts', 'reload.js')
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, HS2_CALLED: called },
    timeout: 5000,
  })
  return { status, stdout, stderr, askedHammerspoon: fs.existsSync(called) }
}

for (const flag of ['--help', '-h']) {
  test(`${flag} says how the command is used and what its exit statuses mean`, (t) => {
    const { status, stdout, askedHammerspoon } = reload(t, [flag])

    assert.equal(status, 0)
    assert.match(stdout, /^Usage: /)
    assert.match(stdout, /npm run reload/)
    assert.match(stdout, /Exit status:\n +0 .*\n +1 /)
    assert.equal(askedHammerspoon, false)
  })
}

test('an argument it does not know is refused, and nothing is reloaded', (t) => {
  const { status, stderr, askedHammerspoon } = reload(t, ['--hlep'])

  assert.equal(status, 2)
  assert.match(stderr, /--hlep/)
  assert.match(stderr, /--help/)
  assert.equal(askedHammerspoon, false)
})
