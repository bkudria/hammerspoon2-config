'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { openHistory } = require('../out/src/history')

const random = (length) => new Uint8Array(randomBytes(length))

// A history in a file of its own, and the keychain that its private keys go to
function setUp(t) {
  const directory = mkdtempSync(join(tmpdir(), 'history-'))
  t.after(() => rmSync(directory, { recursive: true }))
  const keychain = new Map()
  const open = () => openHistory(join(directory, 'clips.sqlite'), random, (name, key) => keychain.set(name, key))
  const read = (history) => history.read(keychain.get(history.keyName))
  return { directory, keychain, open, read }
}

test('what is recorded can be read back, with its time', (t) => {
  const { open, read } = setUp(t)
  const history = open()
  history.record({ text: 'first', at: 1000 })
  history.record({ text: '  indented\n', at: 2000 })
  assert.deepEqual(read(history), {
    clips: [{ text: 'first', at: 1000 }, { text: '  indented\n', at: 2000 }],
    unreadable: 0,
  })
})

test('the app that a clip came from is kept with it', (t) => {
  const { open, read } = setUp(t)
  const history = open()
  const clip = { text: 'copied', at: 1, app: { id: 'com.apple.Safari', name: 'Safari' } }
  history.record(clip)
  assert.deepEqual(read(history).clips, [clip])
})

test('a history opened again keeps its key, and adds to what is there', (t) => {
  const { keychain, open, read } = setUp(t)
  const before = open()
  before.record({ text: 'before', at: 1 })
  before.close()

  const after = open()
  after.record({ text: 'after', at: 2 })
  assert.equal(keychain.size, 1)
  assert.deepEqual(read(after).clips.map(({ text }) => text), ['before', 'after'])
})

test('blank text is not recorded', (t) => {
  const { open, read } = setUp(t)
  const history = open()
  history.record({ text: '', at: 1 })
  assert.equal(history.record({ text: ' \n\t', at: 2 }), false)
  assert.equal(history.record({ text: 'x', at: 3 }), true)
  assert.deepEqual(read(history).clips, [{ text: 'x', at: 3 }])
})

test('with the wrong private key nothing is read, and every clip is counted as unreadable', (t) => {
  const { open } = setUp(t)
  const history = open()
  history.record({ text: 'one', at: 1 })
  history.record({ text: 'two', at: 2 })
  assert.deepEqual(history.read(random(32)), { clips: [], unreadable: 2 })
})

test('no text is in the files on disk', (t) => {
  const { directory, open } = setUp(t)
  const history = open()
  history.record({ text: 'a very recognizable clip', at: 1 })
  history.close()
  for (const file of readdirSync(directory)) {
    assert.ok(!readFileSync(join(directory, file)).includes('recognizable'), file)
  }
})

test('a keychain that refuses the private key leaves no history that could never be read', (t) => {
  const { directory, open, read } = setUp(t)
  const refuse = () => { throw new Error('refused') }
  assert.throws(() => openHistory(join(directory, 'clips.sqlite'), random, refuse), /refused/)

  const history = open()
  history.record({ text: 'clip', at: 1 })
  assert.equal(read(history).clips.length, 1)
})
