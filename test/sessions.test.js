"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { byUrgency, needsAttention, parseSessions, startedToNeedAttention } = require("../out/src/sessions")

// As `it2 session list --json` prints them, with the status as what was formatted
const listed = (...sessions) =>
  JSON.stringify(
    sessions.map(([id, name, formatted]) => ({ id, name, formatted, tab_id: "1", window_id: "pty-1", cols: 80 })),
  )

const session = (id, status) => ({ id, name: `name of ${id}`, status })

test("each session with a status is read, with its name", () => {
  assert.deepEqual(parseSessions(listed(["a", "config", "working"], ["b", "notes", "waiting"])), [
    { id: "a", name: "config", status: "working" },
    { id: "b", name: "notes", status: "waiting" },
  ])
})

test("a session with no agent in it has no status, and is left out", () => {
  assert.deepEqual(parseSessions(listed(["a", "~", ""], ["b", "notes", "idle"])), [
    { id: "b", name: "notes", status: "idle" },
  ])
  assert.deepEqual(parseSessions("[]"), [])
})

test("output that does not list sessions is an error", () => {
  assert.throws(() => parseSessions("Error: Could not connect to iTerm2"))
  assert.throws(() => parseSessions("null"), /unexpected/)
  assert.throws(() => parseSessions('{"id":"a"}'), /unexpected/)
  assert.throws(() => parseSessions('[{"name":"notes","formatted":"idle"}]'), /unexpected/)
  assert.throws(() => parseSessions("[null]"), /unexpected/)
})

test("a session that is waiting, done or failed needs attention", () => {
  assert.deepEqual(["working", "waiting", "done", "error", "idle", "background"].filter(needsAttention), [
    "waiting",
    "done",
    "error",
  ])
})

test("sessions that need attention come first, and the rest keep their order", () => {
  const sessions = [
    session("a", "working"),
    session("b", "done"),
    session("c", "idle"),
    session("d", "waiting"),
    session("e", "error"),
  ]
  assert.deepEqual(
    byUrgency(sessions).map(({ id }) => id),
    ["b", "d", "e", "a", "c"],
  )
  assert.equal(sessions[0].id, "a")
})

test("a session starts to need attention when it didn't before, or wasn't there", () => {
  const before = [session("a", "working"), session("b", "idle")]
  const after = [session("a", "waiting"), session("b", "idle"), session("c", "done")]
  assert.deepEqual(
    startedToNeedAttention(before, after).map(({ id }) => id),
    ["a", "c"],
  )
})

test("a session that goes on needing attention has not started to", () => {
  const before = [session("a", "waiting"), session("b", "done")]
  const after = [session("a", "done"), session("b", "done")]
  assert.deepEqual(startedToNeedAttention(before, after), [])
})

test("nothing starts to need attention in a first reading", () => {
  assert.deepEqual(startedToNeedAttention(null, [session("a", "waiting")]), [])
})
