'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { searchable, search } = require('../out/src/clips')

const clip = (text, at) => ({ text, at })
const found = (clips, query, limit = 10) => search(searchable(clips), query, limit).map(({ text }) => text)

test('clips come newest first, whatever order they were recorded in', () => {
  assert.deepEqual(found([clip('old', 1), clip('new', 3), clip('middle', 2)], ''), ['new', 'middle', 'old'])
})

test('a text copied more than once appears once, at its latest time', () => {
  const clips = searchable([clip('again', 1), clip('other', 2), clip('again', 3)])
  assert.deepEqual(search(clips, '', 10), [clip('again', 3), clip('other', 2)])
})

test('a query matches inside words and across punctuation, whatever the case', () => {
  const clips = [clip('const fooBarBaz = 1', 1), clip('https://example.com/path?x=1', 2)]
  assert.deepEqual(found(clips, 'barb'), ['const fooBarBaz = 1'])
  assert.deepEqual(found(clips, 'PATH?x'), ['https://example.com/path?x=1'])
})

test('every word of a query has to match, in any order', () => {
  const clips = [clip('git push origin main', 1), clip('git pull', 2)]
  assert.deepEqual(found(clips, 'main git'), ['git push origin main'])
  assert.deepEqual(found(clips, '  git  '), ['git pull', 'git push origin main'])
})

test('no more than the limit are found, the newest ones', () => {
  assert.deepEqual(found([clip('a1', 1), clip('a2', 2), clip('a3', 3)], 'a', 2), ['a3', 'a2'])
})
