'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { startModules } = require('../out/src/modules')

// A clock that moves on by the given milliseconds each time it is read.
function steppingClock(...steps) {
  let now = 0
  return () => (now += steps.shift() ?? 0)
}

test('every module starts, in order, even after one fails', () => {
  const started = []
  startModules({
    first: () => started.push('first'),
    broken: () => {
      throw new Error('Deliberate failure')
    },
    last: () => started.push('last'),
  })
  assert.deepEqual(started, ['first', 'last'])
})

test('the report names each module, with how long it took to start and why it failed', () => {
  const failure = new Error('Deliberate failure')
  const report = startModules(
    {
      clock: () => {},
      broken: () => {
        throw failure
      },
    },
    steppingClock(0, 3, 0, 1),
  )
  assert.deepEqual(report, [
    { name: 'clock', ms: 3 },
    { name: 'broken', ms: 1, error: failure },
  ])
})
