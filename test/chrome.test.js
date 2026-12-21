'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { backgroundFileScript, backgroundTabScript } = require('../out/src/apps/chrome')

const lineStarting = (start, script) =>
  script
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith(start))

const jsLine = (url) => lineStarting('execute active tab', backgroundTabScript(url))
const fileLine = (path) => lineStarting('set URL', backgroundFileScript(path))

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

test('the script for a file sends the new tab to its file address', () => {
  assert.equal(fileLine('/tmp/report.html'), 'set URL of active tab to "file:///tmp/report.html"')
})

test('characters with a meaning in an address, or in the script, are escaped in the path of a file', () => {
  assert.equal(fileLine('/tmp/a b/50%#1?"é\\.html'), 'set URL of active tab to "file:///tmp/a%20b/50%25%231%3F%22%C3%A9%5C.html"')
})
