'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { dimmingScript } = require('../out/src/mode')

const script = (intensity) =>
  ['tell application "HazeOver"', 'set enabled to true', `set intensity to ${intensity}`, 'end tell'].join('\n')

test('normal mode turns HazeOver on and dims a little', () => {
  assert.equal(dimmingScript('normal'), script(30))
})

test('media mode turns HazeOver on and dims all the way', () => {
  assert.equal(dimmingScript('media'), script(100))
})
