'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const SCRIPT = 'scripts/bundle.js'

// Runs the bundler in a throwaway project, where npx records its arguments instead of running esbuild.
function bundle(t, dependencies) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-test-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))

  const script = path.join(root, SCRIPT)
  fs.mkdirSync(path.dirname(script), { recursive: true })
  fs.copyFileSync(path.join(__dirname, '..', SCRIPT), script)
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ dependencies }))

  const bin = path.join(root, 'bin')
  const npxLog = path.join(root, 'npx.log')
  fs.mkdirSync(bin)
  fs.writeFileSync(path.join(bin, 'npx'), '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$NPX_LOG"\n', { mode: 0o755 })

  const { status, stdout } = spawnSync(process.execPath, [script], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, NPX_LOG: npxLog },
  })
  const npxCalls = fs.existsSync(npxLog) ? fs.readFileSync(npxLog, 'utf8').trim().split('\n') : []
  return { root, status, stdout, npxCalls }
}

test('with no dependencies, there is nothing to bundle', (t) => {
  const { root, status, stdout, npxCalls } = bundle(t, {})

  assert.equal(status, 0)
  assert.match(stdout, /No dependencies to bundle/)
  assert.deepEqual(npxCalls, [])
  assert.equal(fs.existsSync(path.join(root, 'lib')), false)
})

test('each dependency is bundled into lib/ at the root of the project', (t) => {
  const { root, status, npxCalls } = bundle(t, { 'left-pad': '1.0.0', '@scope/pkg': '1.0.0' })

  assert.equal(status, 0)
  assert.equal(fs.statSync(path.join(root, 'lib')).isDirectory(), true)
  assert.equal(npxCalls.length, 2)
  assert.match(npxCalls[0], / esbuild left-pad /)
  assert.ok(npxCalls[0].endsWith(`--outfile=${path.join(root, 'lib', 'left-pad.js')}`), npxCalls[0])
  assert.match(npxCalls[1], / esbuild @scope\/pkg /)
  assert.ok(npxCalls[1].endsWith(`--outfile=${path.join(root, 'lib', 'scope-pkg.js')}`), npxCalls[1])
})
