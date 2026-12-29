"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const {
  byUrgency,
  createSessions,
  needsAttention,
  parseSessions,
  startedToNeedAttention,
} = require("../out/src/sessions")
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

// iTerm's list, which the test changes. It can't be read while it is null.
function kept(...first) {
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

test("the sessions are unknown until they are read, and then those that iTerm lists", async () => {
  const { sessions, told, start } = kept(["a", "config", "working"], ["b", "~", ""])
  assert.equal(sessions.current(), null)

  await start()
  assert.deepEqual(sessions.current(), [{ id: "a", name: "config", status: "working", folder: "config" }])
  assert.deepEqual(told, [[]])
})

test("the list is read when the sessions start, and every 2 seconds after", async () => {
  const { iterm, pass, start } = kept()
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
  const { sessions, iterm, told, pass, start } = kept(["a", "config", "working"])
  await start()
  await pass(2)
  assert.equal(told.length, 1)

  iterm.output = listed(["a", "config", "idle"])
  await pass(2)
  assert.equal(told.length, 2)
  assert.equal(sessions.current()[0].status, "idle")
})

test("a listener is told which sessions started to need attention", async () => {
  const { iterm, told, pass, start } = kept(["a", "config", "working"], ["b", "notes", "done"])
  await start()

  iterm.output = listed(["a", "config", "waiting"], ["b", "notes", "done"])
  await pass(2)
  assert.deepEqual(told, [[], ["a"]])
})

test("sessions that can't be read are unknown, and the failure is reported once", async () => {
  const { sessions, iterm, told, failures, pass, start } = kept(["a", "config", "working"])
  await start()

  iterm.output = null
  await pass(2)
  await pass(2)
  assert.equal(sessions.current(), null)
  assert.deepEqual(told, [[], []])
  assert.equal(failures.length, 1)
  assert.match(failures[0], /it2 failed/)

  iterm.output = listed(["a", "config", "working"])
  await pass(2)
  assert.equal(sessions.current().length, 1)
  assert.equal(told.length, 3)

  iterm.output = "not a list"
  await pass(2)
  assert.equal(sessions.current(), null)
  assert.equal(failures.length, 2)
})

test("a session that needed attention before a failed reading has not started to after it", async () => {
  const { iterm, told, pass, start } = kept(["a", "config", "waiting"])
  await start()
  iterm.output = null
  await pass(2)

  iterm.output = listed(["a", "config", "waiting"], ["b", "notes", "error"])
  await pass(2)
  assert.deepEqual(told, [[], [], ["b"]])
})

test("a listener that fails is reported, and the others and the reading go on", async () => {
  const { sessions, iterm, told, failures, pass } = kept(["a", "config", "working"])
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
