'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { dimmingScript, toMode } = require('../out/src/mode')

const script = (intensity) =>
  ['tell application "HazeOver"', 'set enabled to true', `set intensity to ${intensity}`, 'end tell'].join('\n')

test('normal mode turns HazeOver on and dims a little', () => {
  assert.equal(dimmingScript('normal'), script(30))
})

test('media mode turns HazeOver on and dims all the way', () => {
  assert.equal(dimmingScript('media'), script(100))
})

test('a saved mode that exists is read as that mode', () => {
  assert.equal(toMode('normal'), 'normal')
  assert.equal(toMode('media'), 'media')
})

test('nothing saved is read as no mode', () => {
  assert.equal(toMode(null), null)
  assert.equal(toMode(undefined), null)
})

test('a saved value that names no mode is read as no mode', () => {
  assert.equal(toMode('cinema'), null)
  assert.equal(toMode('toString'), null)
  assert.equal(toMode(1), null)
  assert.equal(toMode(['media']), null)
})
