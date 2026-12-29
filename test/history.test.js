"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { randomBytes } = require("node:crypto")
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require("node:fs")
const { tmpdir } = require("node:os")
const { join } = require("node:path")
const { DatabaseSync } = require("node:sqlite")
const { openHistory, statsText } = require("../out/src/clipboard/history")

const random = (length) => new Uint8Array(randomBytes(length))

// A history in a file of its own, and the keychain that its private keys go to
function setUp(t) {
  const directory = mkdtempSync(join(tmpdir(), "history-"))
  t.after(() => rmSync(directory, { recursive: true }))
  const keychain = new Map()
  const open = () => openHistory(join(directory, "clips.sqlite"), random, (name, key) => keychain.set(name, key))
  const read = (history) => history.read(keychain.get(history.keyName))
  return { directory, keychain, open, read }
}

test("what is recorded can be read back, with its time", (t) => {
  const { open, read } = setUp(t)
  const history = open()
  history.record({ text: "first", at: 1000 })
  history.record({ text: "  indented\n", at: 2000 })
  const { clips, unreadable } = read(history)
  assert.deepEqual(clips, [
    { text: "first", at: 1000 },
    { text: "  indented\n", at: 2000 },
  ])
  assert.equal(unreadable, 0)
})

test("the app that a clip came from is kept with it", (t) => {
  const { open, read } = setUp(t)
  const history = open()
  const clip = { text: "copied", at: 1, app: { id: "com.apple.Safari", name: "Safari" } }
  history.record(clip)
  assert.deepEqual(read(history).clips, [clip])
})

test("a history opened again keeps its key, and adds to what is there", (t) => {
  const { keychain, open, read } = setUp(t)
  const before = open()
  before.record({ text: "before", at: 1 })
  before.close()

  const after = open()
  after.record({ text: "after", at: 2 })
  assert.equal(keychain.size, 1)
  assert.deepEqual(
    read(after).clips.map(({ text }) => text),
    ["before", "after"],
  )
})

test("blank text is not recorded", (t) => {
  const { open, read } = setUp(t)
  const history = open()
  history.record({ text: "", at: 1 })
  assert.equal(history.record({ text: " \n\t", at: 2 }), null)
  assert.deepEqual(history.record({ text: "x", at: 3 }), { text: "x", at: 3 })
  assert.deepEqual(read(history).clips, [{ text: "x", at: 3 }])
})

test("with the wrong private key nothing is read, and every clip is counted as unreadable", (t) => {
  const { open } = setUp(t)
  const history = open()
  history.record({ text: "one", at: 1 })
  history.record({ text: "two", at: 2 })
  const { clips, unreadable } = history.read(random(32))
  assert.deepEqual(clips, [])
  assert.equal(unreadable, 2)
})

test("no text is in the files on disk", (t) => {
  const { directory, open } = setUp(t)
  const history = open()
  history.record({ text: "a very recognizable clip", at: 1 }, { html: "<b>recognizable</b>" })
  history.close()
  for (const file of readdirSync(directory)) {
    assert.ok(!readFileSync(join(directory, file)).includes("recognizable"), file)
  }
})

test("a keychain that refuses the private key leaves no history that could never be read", (t) => {
  const { directory, open, read } = setUp(t)
  const refuse = () => {
    throw new Error("refused")
  }
  assert.throws(() => openHistory(join(directory, "clips.sqlite"), random, refuse), /refused/)

  const history = open()
  history.record({ text: "clip", at: 1 })
  assert.equal(read(history).clips.length, 1)
})

test("the formatting of a clip is read on its own, in this session and in a later one", (t) => {
  const { open, read } = setUp(t)
  const rich = { html: "<b>bold</b>", rtf: "{\\rtf1 bold}" }
  const before = open()
  const recorded = before.record({ text: "bold", at: 1 }, rich)
  before.record({ text: "plain", at: 2 })
  assert.deepEqual(read(before).richOf(recorded), rich)
  before.close()

  const { clips, richOf } = read(open())
  assert.deepEqual(clips.map(richOf), [rich, null])
})

test("formatting recorded after the history was read can be read too", (t) => {
  const { open, read } = setUp(t)
  const history = open()
  const { richOf } = read(history)
  assert.deepEqual(richOf(history.record({ text: "new", at: 1 }, { html: "<i>new</i>" })), { html: "<i>new</i>" })
})

test("a clip recorded again keeps the formatting it had", (t) => {
  const { open, read } = setUp(t)
  const before = open()
  const recorded = before.record({ text: "bold", at: 1 }, { html: "<b>bold</b>" })
  before.close()

  const after = open()
  after.record({ ...recorded, at: 2 })
  const { clips, richOf } = read(after)
  assert.deepEqual(
    clips.map(({ at }) => at),
    [1, 2],
  )
  assert.deepEqual(richOf(clips[1]), { html: "<b>bold</b>" })
})

test("a history from before formatting was kept opens, and keeps its clips", (t) => {
  const { directory, open, read } = setUp(t)
  const before = open()
  before.record({ text: "old", at: 1 })
  before.close()
  const database = new DatabaseSync(join(directory, "clips.sqlite"))
  database.exec("drop table rich")
  database.close()

  const after = open()
  after.record({ text: "new", at: 2 }, { html: "<b>new</b>" })
  const { clips, richOf } = read(after)
  assert.deepEqual(
    clips.map(({ text }) => text),
    ["old", "new"],
  )
  assert.deepEqual(richOf(clips[1]), { html: "<b>new</b>" })
})

// Makes the history's next clips fail to be stored, until the function it returns is called
function refuseClips(directory) {
  const database = new DatabaseSync(join(directory, "clips.sqlite"))
  database.exec("create trigger refuse before insert on clips begin select raise(abort, 'refused'); end")
  return () => {
    database.exec("drop trigger refuse")
    database.close()
  }
}

test("a clip that can't be stored leaves nothing behind, and the next one is recorded", (t) => {
  const { directory, open, read } = setUp(t)
  const history = open()
  const allowClips = refuseClips(directory)
  assert.throws(() => history.record({ text: "lost", at: 1 }, { html: "<b>lost</b>" }), /refused/)
  const { bytes: _, ...counts } = history.stats()
  assert.deepEqual(counts, { clips: 0, formattingRecords: 0, sessions: 0 })

  allowClips()
  const kept = history.record({ text: "kept", at: 2 }, { html: "<b>kept</b>" })
  const { clips, richOf } = read(history)
  assert.deepEqual(clips, [kept])
  assert.deepEqual(richOf(kept), { html: "<b>kept</b>" })
})

test("a clip that can't be stored later in a session keeps the clips before it", (t) => {
  const { directory, open, read } = setUp(t)
  const history = open()
  history.record({ text: "before", at: 1 })
  const allowClips = refuseClips(directory)
  assert.throws(() => history.record({ text: "lost", at: 2 }, { html: "<b>lost</b>" }), /refused/)

  allowClips()
  const after = history.record({ text: "after", at: 3 }, { html: "<b>after</b>" })
  // The lost clip's place is not used again: the place makes the nonce
  assert.deepEqual(after.rich, { session: 1, place: 3 })
  assert.deepEqual(
    read(history).clips.map(({ text }) => text),
    ["before", "after"],
  )
  const { bytes: _, ...counts } = history.stats()
  assert.deepEqual(counts, { clips: 2, formattingRecords: 1, sessions: 1 })
})

test("a history can be described without its private key", (t) => {
  const { open } = setUp(t)
  const before = open()
  before.record({ text: "one", at: 1 }, { html: "<b>one</b>" })
  before.record({ text: "two", at: 2 })
  before.close()

  const history = open()
  history.record({ text: "three", at: 3 })
  const { bytes, ...counts } = history.stats()
  assert.deepEqual(counts, { clips: 3, formattingRecords: 1, sessions: 2 })
  assert.ok(bytes > 0)
})

test("two copies of a clip that share its formatting count as one formatting record", (t) => {
  const { open } = setUp(t)
  const history = open()
  const recorded = history.record({ text: "bold", at: 1 }, { html: "<b>bold</b>" })
  history.record({ ...recorded, at: 2 })
  const { bytes: _, ...counts } = history.stats()
  assert.deepEqual(counts, { clips: 2, formattingRecords: 1, sessions: 1 })
})

test("the description gives the size in the unit that suits it", () => {
  const stats = { clips: 12345, formattingRecords: 678, sessions: 2 }
  assert.equal(
    statsText({ ...stats, bytes: 53_248 }),
    "12,345 clips and 678 formatting records, from 2 sessions, in 53 KB",
  )
  assert.equal(
    statsText({ ...stats, bytes: 12_340_000 }),
    "12,345 clips and 678 formatting records, from 2 sessions, in 12.3 MB",
  )
})
