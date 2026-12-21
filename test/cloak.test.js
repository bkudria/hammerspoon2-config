'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { isInUse, mayCloak } = require('../out/src/cloak')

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

const elsewhere = { focused: other, pointer: other }

test('a screen that is not in use may be cloaked in normal mode', () => {
  assert.equal(mayCloak(oled, elsewhere, 'normal'), true)
})

test('a screen in use may not be cloaked', () => {
  assert.equal(mayCloak(oled, { focused: other, pointer: oled }, 'normal'), false)
})

test('no screen may be cloaked in media mode', () => {
  assert.equal(mayCloak(oled, elsewhere, 'media'), false)
})

test('a screen that is not in use may be cloaked when no mode was ever chosen', () => {
  assert.equal(mayCloak(oled, elsewhere, null), true)
})
