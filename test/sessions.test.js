"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { byUrgency, callers, createSessions, logStatuses, parseSessions } = require("../out/src/sessions")
const { createTestClock } = require("./support/test-clock")

// As `it2 session list --json` prints them, with the status, the job in front and the folder as what was formatted
const listed = (...sessions) =>
  JSON.stringify(
    sessions.map(([id, name, status, path = `/Users/me/code/${name}`, job = "claude"]) => ({
      id,
      name,
      formatted: `${status}|${job}|${path}`,
      tab_id: "1",
      window_id: "pty-1",
      cols: 80,
    })),
  )

const session = (id, status) => ({ id, name: `name of ${id}`, status, folder: `folder of ${id}` })

test("each session with a status is read, with its name and the name of its folder", () => {
  assert.deepEqual(parseSessions(listed(["a", "config", "working"], ["b", "notes", "waiting", "/tmp/scratch"])), [
    { id: "a", name: "config", status: "working", folder: "config" },
    { id: "b", name: "notes", status: "waiting", folder: "scratch" },
  ])
})

test("a session with no agent in it has no status, and is left out", () => {
  assert.deepEqual(parseSessions(listed(["a", "~", ""], ["b", "notes", "idle"])), [
    { id: "b", name: "notes", status: "idle", folder: "notes" },
  ])
  assert.deepEqual(parseSessions("[]"), [])
})

test("a session that is back at its shell has no agent, whatever status it was left with", () => {
  const at = (job, status) => parseSessions(listed(["a", "notes", status, "/tmp/notes", job])).length
  assert.deepEqual(
    ["zsh", "-zsh", "bash", "fish"].map((shell) => at(shell, "idle")),
    [0, 0, 0, 0],
  )
  assert.equal(at("zsh", "working"), 0)
  assert.equal(at("claude", "idle"), 1)
  assert.equal(at("vim", "idle"), 1)
  assert.equal(at("", "idle"), 1)
})

test("a session inside a repository takes the name of the repository's folder, the nearest one", () => {
  const inside = listed(["a", "config", "working", "/Users/me/code/project/vendor/library/src"])
  const folderWith = (...repositories) =>
    parseSessions(inside, (directory) => repositories.includes(directory))[0].folder
  assert.equal(folderWith("/Users/me/code/project"), "project")
  assert.equal(folderWith("/Users/me/code/project", "/Users/me/code/project/vendor/library"), "library")
  assert.equal(folderWith("/Users/me/code/project/vendor/library/src"), "src")
  assert.equal(folderWith(), "src")
})

test("a session whose folder is not known, or is the root, has no folder name", () => {
  const folders = (output) => parseSessions(output, () => true).map(({ folder }) => folder)
  assert.deepEqual(folders(listed(["a", "config", "working", ""], ["b", "notes", "idle", "/"])), ["", ""])
  assert.deepEqual(folders('[{"id":"a","name":"config","formatted":"idle"}]'), [""])
})

test("output that does not list sessions is an error", () => {
  assert.throws(() => parseSessions("Error: Could not connect to iTerm2"))
  assert.throws(() => parseSessions("null"), /unexpected/)
  assert.throws(() => parseSessions('{"id":"a"}'), /unexpected/)
  assert.throws(() => parseSessions('[{"name":"notes","formatted":"idle"}]'), /unexpected/)
  assert.throws(() => parseSessions("[null]"), /unexpected/)
})

const ids = (sessions) => sessions.map(({ id }) => id)

test("the sessions come by urgency: failed, waiting, idle, done and in the background, each kind in its order", () => {
  const sessions = [
    session("a", "done"),
    session("b", "idle"),
    session("c", "background"),
    session("d", "waiting"),
    session("e", "idle"),
    session("f", "error"),
    session("g", "waiting"),
  ]
  assert.deepEqual(ids(byUrgency(sessions)), ["f", "d", "g", "b", "e", "a", "c"])
  assert.equal(sessions[0].id, "a")
})

test("a session that is working, or has a status of no known kind, is not among them", () => {
  const sessions = [session("a", "working"), session("b", "idle"), session("c", "compacting"), session("d", "Idle")]
  assert.deepEqual(ids(byUrgency(sessions)), ["b"])
})

test("a session calls when it comes to wait, to be done or to fail, or comes in as one of these", () => {
  const before = [session("a", "working"), session("b", "idle"), session("c", "working"), session("d", "working")]
  const after = [
    session("a", "waiting"),
    session("b", "done"),
    session("c", "error"),
    session("d", "idle"),
    session("e", "done"),
    session("f", "background"),
  ]
  assert.deepEqual(ids(callers(before, after)), ["a", "b", "c", "e"])
})

test("a session that goes from one of these to another calls again, and one that stays as it is does not", () => {
  const before = [session("a", "waiting"), session("b", "done"), session("c", "error")]
  const after = [session("a", "done"), session("b", "done"), session("c", "error")]
  assert.deepEqual(ids(callers(before, after)), ["a"])
})

test("nothing calls in a first reading", () => {
  assert.deepEqual(callers(null, [session("a", "waiting")]), [])
})

// iTerm's list, which the test changes. It can't be read while it is null.
function watched(...first) {
  const clock = createTestClock()
  const iterm = { output: listed(...first), reads: 0 }
  const failures = []
  const sessions = createSessions({
    read: async () => {
      iterm.reads++
      if (iterm.output === null) throw new Error("it2 failed")
      return iterm.output
    },
    every: clock.every,
    reportFailure: (message) => failures.push(message),
  })
  const told = []
  sessions.watch((started) => told.push(started.map(({ id }) => id)))

  const pass = async (seconds) => {
    clock.pass(seconds)
    await settle()
  }
  const start = async () => {
    sessions.start()
    await settle()
  }
  return { sessions, iterm, told, failures, pass, start }
}

test("there are no sessions until they are read, and then those that iTerm lists", async () => {
  const { sessions, told, start } = watched(["a", "config", "working"], ["b", "~", ""])
  assert.deepEqual(sessions.current(), [])
  assert.equal(sessions.stale(), false)

  await start()
  assert.deepEqual(sessions.current(), [{ id: "a", name: "config", status: "working", folder: "config" }])
  assert.equal(sessions.stale(), false)
  assert.deepEqual(told, [[]])
})

test("the list is read when the sessions start, and every 2 seconds after", async () => {
  const { iterm, pass, start } = watched()
  await start()
  assert.equal(iterm.reads, 1)

  await pass(1)
  assert.equal(iterm.reads, 1)
  await pass(1)
  assert.equal(iterm.reads, 2)
  await pass(2)
  assert.equal(iterm.reads, 3)
})

test("a reading that is still under way is not started again", async () => {
  const clock = createTestClock()
  const finish = []
  const sessions = createSessions({
    read: () => new Promise((resolve) => finish.push(() => resolve("[]"))),
    every: clock.every,
  })
  sessions.start()
  clock.pass(2)
  clock.pass(2)
  assert.equal(finish.length, 1)

  finish[0]()
  await settle()
  assert.deepEqual(sessions.current(), [])
  clock.pass(2)
  assert.equal(finish.length, 2)
})

test("a listener hears of a change, and not of a reading that is the same", async () => {
  const { sessions, iterm, told, pass, start } = watched(["a", "config", "working"])
  await start()
  await pass(2)
  assert.equal(told.length, 1)

  iterm.output = listed(["a", "config", "idle"])
  await pass(2)
  assert.equal(told.length, 2)
  assert.equal(sessions.current()[0].status, "idle")
})

test("a listener is told which sessions called", async () => {
  const { iterm, told, pass, start } = watched(["a", "config", "working"], ["b", "notes", "done"])
  await start()

  iterm.output = listed(["a", "config", "waiting"], ["b", "notes", "done"])
  await pass(2)
  assert.deepEqual(told, [[], ["a"]])
})

test("sessions that can't be read stay as they were last read, and stale, and the failure is reported once", async () => {
  const { sessions, iterm, told, failures, pass, start } = watched(["a", "config", "working"])
  await start()
  const lastRead = sessions.current()

  iterm.output = null
  await pass(2)
  await pass(2)
  assert.deepEqual(sessions.current(), lastRead)
  assert.equal(sessions.stale(), true)
  assert.deepEqual(told, [[], []])
  assert.equal(failures.length, 1)
  assert.match(failures[0], /it2 failed/)

  iterm.output = listed(["a", "config", "working"])
  await pass(2)
  assert.equal(sessions.stale(), false)
  assert.equal(told.length, 3)

  iterm.output = "not a list"
  await pass(2)
  assert.equal(sessions.stale(), true)
  assert.equal(failures.length, 2)
})

test("stale sessions can be dismissed, and there are none then until a reading succeeds", async () => {
  const { sessions, iterm, told, pass, start } = watched(["a", "config", "idle"])
  await start()
  iterm.output = null
  await pass(2)

  sessions.dismiss()
  assert.deepEqual(sessions.current(), [])
  assert.equal(sessions.stale(), true)
  assert.equal(told.length, 3)
  await pass(2)
  assert.deepEqual(sessions.current(), [])
  assert.equal(told.length, 3)

  iterm.output = listed(["a", "config", "idle"])
  await pass(2)
  assert.equal(sessions.current().length, 1)
  assert.equal(sessions.stale(), false)
  assert.equal(told.length, 4)
})

test("sessions that were dismissed and read again are stale again, and not gone, when a later reading fails", async () => {
  const { sessions, iterm, pass, start } = watched(["a", "config", "idle"])
  await start()
  iterm.output = null
  await pass(2)
  sessions.dismiss()
  iterm.output = listed(["a", "config", "idle"])
  await pass(2)

  iterm.output = null
  await pass(2)
  assert.equal(sessions.current().length, 1)
  assert.equal(sessions.stale(), true)
})

test("dismissing does nothing to sessions that are not stale, or that were dismissed already", async () => {
  const { sessions, iterm, told, pass, start } = watched(["a", "config", "idle"])
  await start()
  sessions.dismiss()
  assert.equal(sessions.current().length, 1)
  assert.equal(told.length, 1)

  iterm.output = null
  await pass(2)
  sessions.dismiss()
  sessions.dismiss()
  assert.equal(told.length, 3)
})

test("a session that called before it was dismissed does not call again when it is read", async () => {
  const { sessions, iterm, told, pass, start } = watched(["a", "config", "waiting"])
  await start()
  iterm.output = null
  await pass(2)
  sessions.dismiss()

  iterm.output = listed(["a", "config", "waiting"])
  await pass(2)
  assert.deepEqual(told.at(-1), [])
})

test("a session that called before a failed reading does not call again after it", async () => {
  const { iterm, told, pass, start } = watched(["a", "config", "waiting"])
  await start()
  iterm.output = null
  await pass(2)

  iterm.output = listed(["a", "config", "waiting"], ["b", "notes", "error"])
  await pass(2)
  assert.deepEqual(told, [[], [], ["b"]])
})

test("a listener that fails is reported, and the others and the reading go on", async () => {
  const { sessions, iterm, told, failures, pass } = watched(["a", "config", "working"])
  const late = []
  sessions.watch(() => {
    throw new Error("can't draw")
  })
  sessions.watch(() => late.push("told"))
  sessions.start()
  await settle()
  assert.deepEqual(late, ["told"])
  assert.match(failures[0], /can't draw/)

  iterm.output = listed(["a", "config", "done"])
  await pass(2)
  assert.deepEqual(told, [[], ["a"]])
  assert.equal(late.length, 2)
})

test("the sessions are given the folders of the repositories that they are in", async () => {
  const clock = createTestClock()
  const sessions = createSessions({
    read: async () => listed(["a", "config", "working", "/Users/me/code/project/src"]),
    every: clock.every,
    isRepository: (directory) => directory === "/Users/me/code/project",
  })
  sessions.start()
  await settle()
  assert.equal(sessions.current()[0].folder, "project")
})

test("the statuses are logged when they change, and as unknown while the sessions are stale", async () => {
  const { sessions, iterm, pass, start } = watched(["a", "config", "working"], ["b", "notes", "idle"])
  const logged = []
  logStatuses(sessions, (message) => logged.push(message))
  await start()
  assert.deepEqual(logged, ["Sessions: working, idle"])

  iterm.output = listed(["a", "moved", "working"], ["b", "notes", "idle"])
  await pass(2)
  assert.equal(logged.length, 1)

  iterm.output = null
  await pass(2)
  iterm.output = listed()
  await pass(2)
  assert.deepEqual(logged.slice(1), ["Sessions: unknown", "Sessions: none"])
})
