"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createSessionCycle, nextSession } = require("../out/src/sessioncycle")

const session = (id, status) => ({ id, name: id, status, folder: id })

const sessions = [
  session("working 1", "working"),
  session("done", "done"),
  session("waiting", "waiting"),
  session("working 2", "working"),
  session("error", "error"),
  session("idle", "idle"),
  session("background", "background"),
]

// The IDs that presses go to, one after another
function visited(front, presses, list = sessions) {
  const ids = []
  for (let press = 0; press < presses; press++) {
    front = nextSession(list, front)?.id ?? null
    ids.push(front)
  }
  return ids
}

test("the sessions follow each other by urgency, those that are working last, and then start over", () => {
  assert.deepEqual(visited("error", 7), ["waiting", "idle", "done", "background", "working 1", "working 2", "error"])
})

test("from a tab with no agent, or an unknown one, the most urgent is next", () => {
  assert.equal(nextSession(sessions, "a shell").id, "error")
  assert.equal(nextSession(sessions, null).id, "error")
})

test("with no session, or only the one in front, there is none to go to", () => {
  assert.equal(nextSession([], "a shell"), null)
  assert.equal(nextSession([session("only", "idle")], "only"), null)
  assert.equal(nextSession([session("only", "idle")], "a shell").id, "only")
})

// iTerm with the session of this ID in front, which takes a moment to answer and to show another
function cycleFrom(front, list = sessions) {
  const iterm = { front, shown: [], failing: false }
  const next = createSessionCycle({
    sessions: () => list,
    front: async () => {
      await Promise.resolve()
      return iterm.front
    },
    jump: async (id) => {
      if (iterm.failing) throw new Error("no such session")
      await Promise.resolve()
      iterm.front = id
      iterm.shown.push(id)
    },
  })
  return { iterm, next }
}

test("presses that come faster than iTerm answers each go one session further", async () => {
  const { iterm, next } = cycleFrom("error")
  await Promise.all([next(), next(), next()])
  assert.deepEqual(iterm.shown, ["waiting", "idle", "done"])
})

test("a press with no session to go to leaves iTerm alone", async () => {
  const { iterm, next } = cycleFrom("a shell", [])
  await next()
  assert.deepEqual(iterm.shown, [])
})

test("a jump that fails fails its press, and the next press works", async () => {
  const { iterm, next } = cycleFrom("error")
  iterm.failing = true
  await assert.rejects(next(), /no such session/)
  iterm.failing = false
  await next()
  assert.deepEqual(iterm.shown, ["waiting"])
})
