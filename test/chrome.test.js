'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { backgroundTabScript } = require('../out/src/apps/chrome')

const jsLine = (url) =>
  backgroundTabScript(url)
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('execute active tab'))

test('the script sends the new tab to the address', () => {
  assert.equal(
    jsLine('https://example.com/a?b=c&d=%20#e'),
    'execute active tab javascript "document.location.href = \\"https://example.com/a?b=c&d=%20#e\\";"',
  )
})

test('an address with quotes or backslashes stays inside its string', () => {
  assert.equal(
    jsLine('https://example.com/"\\'),
    'execute active tab javascript "document.location.href = \\"https://example.com/%22%5C\\";"',
  )
})
