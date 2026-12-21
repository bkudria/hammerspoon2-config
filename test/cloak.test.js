'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { isInUse } = require('../out/src/cloak')

const oled = { uuid: 'oled' }
const other = { uuid: 'other' }

test('a screen is in use while it holds the focused window', () => {
  assert.equal(isInUse(oled, { focused: oled, pointer: other }), true)
})

test('a screen is in use while it holds the pointer', () => {
  assert.equal(isInUse(oled, { focused: other, pointer: oled }), true)
})

test('a screen is not in use while the focused window and the pointer are elsewhere', () => {
  assert.equal(isInUse(oled, { focused: other, pointer: other }), false)
})

test('a screen is not in use when no window has focus and the pointer is on no screen', () => {
  assert.equal(isInUse(oled, { focused: null, pointer: null }), false)
})
