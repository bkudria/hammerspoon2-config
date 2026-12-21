'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { consoleIsOpen, windowBehind } = require('../out/src/console')

test('the console is open while Hammerspoon 2 has a window titled Console', () => {
  assert.equal(consoleIsOpen(['', 'Console']), true)
})

test('the console is closed while Hammerspoon 2 has only its overlays, which have no title', () => {
  assert.equal(consoleIsOpen(['']), false)
})

test('the console is closed while Hammerspoon 2 has no window', () => {
  assert.equal(consoleIsOpen([]), false)
})

test('a window without a title is not the console', () => {
  assert.equal(consoleIsOpen([null]), false)
})

const hammerspoon = 1
const cover = { pid: hammerspoon, isStandard: false }
const terminal = { pid: 2, isStandard: true }
const browser = { pid: 3, isStandard: true }

test('the window behind the console is the one in front of the others', () => {
  assert.equal(windowBehind([terminal, browser], hammerspoon), terminal)
})

test("the window behind the console is not one of Hammerspoon 2's own", () => {
  const settings = { pid: hammerspoon, isStandard: true }

  assert.equal(windowBehind([cover, settings, browser], hammerspoon), browser)
})

test('the window behind the console is a standard window, not a panel in front of it', () => {
  const panel = { pid: 2, isStandard: false }

  assert.equal(windowBehind([panel, browser, terminal], hammerspoon), browser)
})

test('no window is behind the console when Hammerspoon 2 has the only windows', () => {
  assert.equal(windowBehind([cover], hammerspoon), null)
})
