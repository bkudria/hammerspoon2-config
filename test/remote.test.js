'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { buttonPress, runButton } = require('../out/src/remote')

const chromeFile = require('../out/src/apps/chrome')

const chrome = 'com.google.Chrome'

test("playpause in Chrome is the press that Chrome's file lists", () => {
  const { press } = buttonPress(chrome, 'playpause')
  assert.equal(typeof press, 'function')
  assert.equal(press, chromeFile.buttons.playpause)
})

test("tapup in Reeder is the press that Reeder's file lists", () => {
  const { press } = buttonPress('com.reederapp.5.macOS', 'tapup')
  assert.equal(typeof press, 'function')
  assert.equal(press, require('../out/src/apps/reeder').buttons.tapup)
})

test('tapup in Chrome is a press of its own, apart from playpause', () => {
  const { press } = buttonPress(chrome, 'tapup')
  assert.equal(typeof press, 'function')
  assert.equal(press, chromeFile.buttons.tapup)
  assert.notEqual(press, chromeFile.buttons.playpause)
})

test('a button that an app gives no meaning does nothing', () => {
  assert.deepEqual(buttonPress('com.tinyspeck.slackmacgap', 'playpause'), {})
})

test('a button does nothing in an app that is not listed, or that has no bundle ID', () => {
  assert.deepEqual(buttonPress('com.apple.finder', 'playpause'), {})
  assert.deepEqual(buttonPress(null, 'playpause'), {})
})

test('a name that is not a button is an error, whichever app is in front', () => {
  const error = 'The remote has no button named volume'
  assert.deepEqual(buttonPress(chrome, 'volume'), { error })
  assert.deepEqual(buttonPress(null, 'volume'), { error })
})

test('a name that every object has is not a button either', () => {
  assert.deepEqual(buttonPress(chrome, 'toString'), { error: 'The remote has no button named toString' })
})

test('a press that throws is reported with the name of its button, and does not throw', () => {
  const reports = []
  runButton(
    'playpause',
    () => {
      throw new Error('no such key')
    },
    (message) => reports.push(message),
  )
  assert.deepEqual(reports, ["The remote's playpause button failed: Error: no such key"])
})

test('a press that works reports nothing', () => {
  const reports = []
  let pressed = 0
  runButton('playpause', () => pressed++, (message) => reports.push(message))
  assert.equal(pressed, 1)
  assert.deepEqual(reports, [])
})
