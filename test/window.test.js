'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { fills } = require('../out/src/window')

const screen = { x: 1920, y: 0, w: 1080, h: 1920 }

test('a window whose frame is its screen\'s fills the screen', () => {
  assert.equal(fills({ ...screen }, screen), true)
})

test('a window smaller than its screen does not fill it', () => {
  assert.equal(fills({ ...screen, w: screen.w - 1 }, screen), false)
  assert.equal(fills({ ...screen, h: screen.h - 1 }, screen), false)
})

test('a window of its screen\'s size that is off the screen\'s corner does not fill it', () => {
  assert.equal(fills({ ...screen, x: screen.x + 1 }, screen), false)
  assert.equal(fills({ ...screen, y: screen.y + 1 }, screen), false)
})
