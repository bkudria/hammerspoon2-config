"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createPaste } = require("../out/src/paste")

// A paste whose delay is over only when the test says so
function setUp() {
  const world = { sent: 0, skipped: 0, changeCount: 7, timers: [] }
  const paste = createPaste({
    seconds: 0.1,
    after: (seconds, action) => {
      const timer = { seconds, action, stopped: false }
      world.timers.push(timer)
      return { stop: () => (timer.stopped = true) }
    },
    changeCount: () => world.changeCount,
    send: () => (world.sent += 1),
    skip: () => (world.skipped += 1),
  })
  const pass = () => {
    for (const timer of world.timers.splice(0)) if (!timer.stopped) timer.action()
  }
  return { world, paste, pass }
}

test("a paste is sent once its delay is over", () => {
  const { world, paste, pass } = setUp()
  paste.start()
  assert.equal(world.sent, 0)
  assert.equal(world.timers[0].seconds, 0.1)
  pass()
  assert.equal(world.sent, 1)
})

test("a cancelled paste is never sent, and the next one is", () => {
  const { world, paste, pass } = setUp()
  paste.start()
  paste.cancel()
  pass()
  assert.equal(world.sent, 0)

  paste.start()
  pass()
  assert.equal(world.sent, 1)
})

test("a second paste takes the place of one that is still waiting", () => {
  const { world, paste, pass } = setUp()
  paste.start()
  paste.start()
  pass()
  assert.equal(world.sent, 1)
})

test("a copy made while a paste waits is not pasted in its place", () => {
  const { world, paste, pass } = setUp()
  paste.start()
  world.changeCount += 1
  pass()
  assert.equal(world.sent, 0)
  assert.equal(world.skipped, 1)

  paste.start()
  pass()
  assert.equal(world.sent, 1)
  assert.equal(world.skipped, 1)
})
