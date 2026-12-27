'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { overlayFrames } = require('../out/src/overlay')

const screen = { x: 0, y: 0, w: 2000, h: 1550 }
const text = { w: 600, h: 260 }

test('the box is the text with padding on every side', () => {
  const { box } = overlayFrames(screen, text, 100)
  assert.equal(box.w, 800)
  assert.equal(box.h, 460)
})

test('the box is centered across the screen, with its top a little over a third of the way down', () => {
  const { box } = overlayFrames(screen, text, 100)
  assert.equal(box.x, 600)
  assert.equal(box.y, 605)
})

test('the box is placed on the screen it is given, wherever that screen is', () => {
  const { box } = overlayFrames({ ...screen, x: -2000, y: 300 }, text, 100)
  assert.equal(box.x, -1400)
  assert.equal(box.y, 905)
})

test('the text spans the box and sits midway down it', () => {
  assert.deepEqual(overlayFrames(screen, text, 100).text, { x: 0, y: 100, w: 800, h: 260 })
})

test('a fraction of a point in the text is rounded up, so that nothing is cut off', () => {
  const { box } = overlayFrames(screen, { w: 495.1, h: 234.5 }, 100)
  assert.equal(box.w, 696)
  assert.equal(box.h, 435)
})
