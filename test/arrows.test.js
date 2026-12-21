'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { arrowKeystroke } = require('../out/src/apps/arrows')

const chrome = 'com.google.Chrome'

test('left and right go to the previous and next tab in Chrome', () => {
  assert.deepEqual(arrowKeystroke(chrome, 'left'), { mods: ['cmd', 'shift'], key: '[' })
  assert.deepEqual(arrowKeystroke(chrome, 'right'), { mods: ['cmd', 'shift'], key: ']' })
})

test('an arrow that an app gives no meaning does nothing', () => {
  assert.equal(arrowKeystroke(chrome, 'up'), null)
  assert.equal(arrowKeystroke(chrome, 'down'), null)
})

test('an arrow does nothing in an app that is not listed, or that has no bundle ID', () => {
  assert.equal(arrowKeystroke('com.apple.finder', 'left'), null)
  assert.equal(arrowKeystroke(null, 'left'), null)
})

test('left and right go to the previous and next tab in iTerm and Notion too', () => {
  for (const app of ['com.googlecode.iterm2', 'notion.id']) {
    assert.deepEqual(arrowKeystroke(app, 'left'), { mods: ['cmd', 'shift'], key: '[' })
    assert.deepEqual(arrowKeystroke(app, 'right'), { mods: ['cmd', 'shift'], key: ']' })
  }
})

test('in Slack, left and right go back and forward, and up and down have keys of their own', () => {
  const slack = 'com.tinyspeck.slackmacgap'
  assert.deepEqual(arrowKeystroke(slack, 'left'), { mods: ['cmd'], key: '[' })
  assert.deepEqual(arrowKeystroke(slack, 'right'), { mods: ['cmd'], key: ']' })
  assert.deepEqual(arrowKeystroke(slack, 'up'), { mods: ['cmd'], key: '.' })
  assert.deepEqual(arrowKeystroke(slack, 'down'), { mods: ['cmd', 'shift'], key: 'd' })
})
