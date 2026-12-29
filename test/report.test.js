'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { openOnceStarted } = require('../out/src/apps/chrome')
const { runAction } = require('../out/src/hyper')
const { runButton } = require('../out/src/remote')

// As in Hammerspoon 2, where console.error throws when it is called apart from the console
function strictConsole(t) {
  const reported = []
  t.mock.method(console, 'error', function (message) {
    if (this !== console) throw new TypeError('self type check failed for Objective-C instance method')
    reported.push(message)
  })
  return reported
}

const failing = () => {
  throw new Error('no')
}

test('a Hyper key that fails is reported in the console', async (t) => {
  const reported = strictConsole(t)
  await runAction('b', 'Open Chrome', failing)
  assert.deepEqual(reported, ['Hyper b (Open Chrome) failed: Error: no'])
})

test("a remote's button that fails is reported in the console", (t) => {
  const reported = strictConsole(t)
  runButton('back', failing)
  assert.deepEqual(reported, ["The remote's back button failed: Error: no"])
})

test('a failed wait for Chrome is reported in the console, and the link still opens', async (t) => {
  const reported = strictConsole(t)
  assert.equal(await openOnceStarted(false, failing, () => true), true)
  assert.deepEqual(reported, ['Waiting for Chrome to start failed: Error: no'])
})
