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
  assertOwnPresses(chromeFile, ['playpause', 'tapup', 'tapdown', 'tapleft', 'tapright', 'back', 'mute', 'plus', 'minus', 'screen'])
})

test("each of Reeder's buttons is a press of its own, the one that Reeder's file lists", () => {
  assertOwnPresses(reederFile, ['tapup', 'tapdown', 'tapleft', 'tapright', 'back', 'screen'])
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

const runningZoom = { name: 'the running Zoom' }
const zoomRunning = (bundleID) => (bundleID === zoomFile.bundleID ? runningZoom : null)
const chromeRunning = (bundleID) => (bundleID === chrome ? { name: 'the running Chrome' } : null)

test('while Zoom is running, microphone is the press that Zoom lists for then, with the running Zoom to send it to', () => {
  const press = zoomFile.buttonsWhileRunning?.microphone
  assert.equal(typeof press, 'function')
  for (const front of [chrome, zoomFile.bundleID, 'com.apple.finder', null]) {
    assert.deepEqual(buttonPress(front, 'microphone', zoomRunning), { press, app: runningZoom }, `${front}`)
  }
})

test('while Zoom is running, screen is the press that Zoom lists for then, in place of what the app in front lists', () => {
  const press = zoomFile.buttonsWhileRunning.screen
  assert.equal(typeof press, 'function')
  assert.notEqual(press, zoomFile.buttonsWhileRunning.microphone)
  for (const front of [chrome, reederFile.bundleID, zoomFile.bundleID, 'com.apple.finder', null]) {
    assert.deepEqual(buttonPress(front, 'screen', zoomRunning), { press, app: runningZoom }, `${front}`)
  }
})

test('while Zoom is not running, screen is the press that the app in front lists', () => {
  assert.deepEqual(buttonPress(chrome, 'screen', chromeRunning), { press: chromeFile.buttons.screen })
  assert.deepEqual(buttonPress(slack, 'screen', chromeRunning), {})
  assert.deepEqual(buttonPress(zoomFile.bundleID, 'screen'), {})
})

test('while Zoom is not running, microphone does nothing', () => {
  assert.deepEqual(buttonPress(chrome, 'microphone'), {})
  assert.deepEqual(buttonPress(chrome, 'microphone', chromeRunning), {})
})

test('a running app takes only the buttons that it lists for then', () => {
  assert.deepEqual(buttonPress(chrome, 'playpause', zoomRunning), { press: chromeFile.buttons.playpause })
  assert.deepEqual(buttonPress(zoomFile.bundleID, 'back', zoomRunning), { press: zoomFile.buttons.back })
})

test('power is a button, though no app gives it a meaning', () => {
  for (const front of [chrome, reederFile.bundleID, zoomFile.bundleID, 'com.apple.finder']) {
    assert.deepEqual(buttonPress(front, 'power'), {}, front)
    assert.deepEqual(buttonPress(front, 'power', zoomRunning), {}, front)
  }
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
