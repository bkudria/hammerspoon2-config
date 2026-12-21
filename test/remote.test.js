'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { buttonPress, runButton } = require('../out/src/remote')

const { arrowPress } = require('../out/src/arrows')
const chromeFile = require('../out/src/apps/chrome')
const reederFile = require('../out/src/apps/reeder')
const zoomFile = require('../out/src/apps/zoom')

const chrome = chromeFile.bundleID
const slack = 'com.tinyspeck.slackmacgap'

function assertOwnPresses(file, names) {
  const presses = names.map((name) => buttonPress(file.bundleID, name).press)
  names.forEach((name, index) => {
    assert.equal(typeof presses[index], 'function', name)
    assert.equal(presses[index], file.buttons[name], name)
  })
  assert.equal(new Set(presses).size, names.length)
}

test("each of Chrome's buttons is a press of its own, the one that Chrome's file lists", () => {
  assertOwnPresses(chromeFile, ['playpause', 'tapup', 'tapdown', 'tapleft', 'tapright', 'back', 'mute', 'plus', 'minus'])
})

test("each of Reeder's buttons is a press of its own, the one that Reeder's file lists", () => {
  assertOwnPresses(reederFile, ['tapup', 'tapdown', 'tapleft', 'tapright', 'back'])
})

test("Zoom's one button is the press that Zoom's file lists", () => {
  assertOwnPresses(zoomFile, ['back'])
})

test('back means the same in every listed app that gives it no meaning of its own', () => {
  const [emacs, iterm, inSlack] = ['org.gnu.Emacs', 'com.googlecode.iterm2', slack].map((bundleID) => buttonPress(bundleID, 'back').press)
  assert.equal(typeof emacs, 'function')
  assert.equal(iterm, emacs)
  assert.equal(inSlack, emacs)
  for (const file of [chromeFile, reederFile, zoomFile]) assert.notEqual(buttonPress(file.bundleID, 'back').press, emacs)
})

test('tapdown in Slack means what the down arrow means there', () => {
  const { press } = buttonPress(slack, 'tapdown')
  assert.equal(typeof press, 'function')
  assert.equal(press, arrowPress(slack, 'down'))
})

test('a button that an app gives no meaning does nothing', () => {
  assert.deepEqual(buttonPress(slack, 'playpause'), {})
  assert.deepEqual(buttonPress(slack, 'tapleft'), {})
  assert.deepEqual(buttonPress(slack, 'tapright'), {})
  for (const name of ['mute', 'plus', 'minus']) assert.deepEqual(buttonPress(reederFile.bundleID, name), {}, name)
  assert.deepEqual(buttonPress('org.gnu.Emacs', 'tapup'), {})
})

test('a button does nothing in an app that is not listed, or that has no bundle ID', () => {
  assert.deepEqual(buttonPress('com.apple.finder', 'playpause'), {})
  assert.deepEqual(buttonPress(null, 'playpause'), {})
  assert.deepEqual(buttonPress('com.apple.finder', 'back'), {})
  assert.deepEqual(buttonPress(null, 'back'), {})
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
