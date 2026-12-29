"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createPaste, createPastedOrigin } = require("../out/src/clipboard/paste")
const { createTestClock } = require("./support/test-clock")

// A paste that waits for 0.1 seconds
function setUp() {
  const clock = createTestClock()
  const world = { sent: 0, skipped: 0, changeCount: 7 }
  const paste = createPaste({
    seconds: 0.1,
    after: clock.after,
    changeCount: () => world.changeCount,
    send: () => (world.sent += 1),
    skip: () => (world.skipped += 1),
  })
  return { world, paste, pass: clock.pass }
}

test("a paste is sent once its delay is over", () => {
  const { world, paste, pass } = setUp()
  paste.start(world.changeCount)
  pass(0.09)
  assert.equal(world.sent, 0)
  pass(0.01)
  assert.equal(world.sent, 1)
})

test("a cancelled paste is never sent, and the next one is", () => {
  const { world, paste, pass } = setUp()
  paste.start(world.changeCount)
  paste.cancel()
  pass(0.1)
  assert.equal(world.sent, 0)

  paste.start(world.changeCount)
  pass(0.1)
  assert.equal(world.sent, 1)
})

test("a second paste takes the place of one that is still waiting", () => {
  const { world, paste, pass } = setUp()
  paste.start(world.changeCount)
  paste.start(world.changeCount)
  pass(0.1)
  assert.equal(world.sent, 1)
})

test("a copy made while a paste waits is not pasted in its place", () => {
  const { world, paste, pass } = setUp()
  paste.start(world.changeCount)
  world.changeCount += 1
  pass(0.1)
  assert.equal(world.sent, 0)
  assert.equal(world.skipped, 1)

  paste.start(world.changeCount)
  pass(0.1)
  assert.equal(world.sent, 1)
  assert.equal(world.skipped, 1)
})

const clip = {
  text: "copied",
  at: 1,
  app: { id: "com.apple.Safari", name: "Safari" },
  rich: { session: 1, place: 2 },
}
const origin = { app: clip.app, rich: clip.rich }

test("the change that a paste made has the clip's origin, without its text, once", () => {
  const pasted = createPastedOrigin()
  pasted.keep(clip, 7)
  assert.deepEqual(pasted.take(7), origin)
  assert.equal(pasted.take(7), null)
})

test("a later change has no origin, and discards the one kept", () => {
  const pasted = createPastedOrigin()
  pasted.keep(clip, 7)
  assert.equal(pasted.take(8), null)
  assert.equal(pasted.take(7), null)
})

test("an earlier change that is handled late leaves the origin for its own", () => {
  const pasted = createPastedOrigin()
  pasted.keep(clip, 7)
  assert.equal(pasted.take(6), null)
  assert.deepEqual(pasted.take(7), origin)
})
