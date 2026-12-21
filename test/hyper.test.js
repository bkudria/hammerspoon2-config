'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { planKeys, runAction } = require('../out/src/hyper')

async function failuresOf(action) {
  const failures = []
  await runAction('A', 'Open Chrome', action, (message) => failures.push(message))
  return failures
}

test('an action that succeeds reports nothing', async () => {
  assert.deepEqual(await failuresOf(() => {}), [])
  assert.deepEqual(await failuresOf(async () => true), [])
  assert.deepEqual(await failuresOf(async () => undefined), [])
})

test('an action that throws is reported with its key and description', async () => {
  const failures = await failuresOf(() => {
    throw new Error('Deliberate failure')
  })
  assert.deepEqual(failures, ['Hyper A (Open Chrome) failed: Error: Deliberate failure'])
})

test('an action whose promise rejects is reported with its key and description', async () => {
  const failures = await failuresOf(async () => {
    throw new Error('Deliberate failure')
  })
  assert.deepEqual(failures, ['Hyper A (Open Chrome) failed: Error: Deliberate failure'])
})

test('an action whose promise resolves to false is reported as having failed', async () => {
  assert.deepEqual(await failuresOf(async () => false), ['Hyper A (Open Chrome) failed'])
})

test('a key listed with no action is not bound, so the tool that holds it keeps it', () => {
  const openChrome = () => {}
  const keys = { b: ['Open Chrome', openChrome], '-': ['Notification Center'] }
  assert.deepEqual(planKeys(keys, () => true), { toBind: [['b', 'Open Chrome', openChrome]], unassignable: [] })
})

test('a key that is not assignable is reported and not bound, whether or not it has an action', () => {
  const openChrome = () => {}
  const keys = {
    b: ['Open Chrome', openChrome],
    semicolon: ['Open the emoji picker', () => {}],
    minus: ['Notification Center'],
  }
  assert.deepEqual(planKeys(keys, (key) => key === 'b'), {
    toBind: [['b', 'Open Chrome', openChrome]],
    unassignable: [
      ['semicolon', 'Open the emoji picker'],
      ['minus', 'Notification Center'],
    ],
  })
})
