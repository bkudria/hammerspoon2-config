'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { scriptResult } = require('../out/src/applescript')

test('a script that ran gives what it returned', () => {
  assert.equal(scriptResult({ success: true, result: true, raw: 'true' }), true)
  assert.deepEqual(scriptResult({ success: true, result: { name: 'a' }, raw: '{name:"a"}' }), { name: 'a' })
})

test('a script that ran and answered false has not failed', () => {
  assert.equal(scriptResult({ success: true, result: false, raw: 'false' }), false)
})

test('a script that failed throws its error message', () => {
  assert.throws(() => scriptResult({ success: false, result: null, raw: 'Google Chrome got an error: boom' }), {
    name: 'Error',
    message: 'Google Chrome got an error: boom',
  })
})
