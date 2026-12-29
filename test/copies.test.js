"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createCopies } = require("../out/src/clipboard/copies")
const { createTestClock } = require("./support/test-clock")

const concealed = "org.nspasteboard.ConcealedType"
const slack = { id: "com.tinyspeck.slackmacgap", name: "Slack" }
const chosen = { text: "chosen", at: 1, app: slack, rich: { session: 1, place: 2 } }

// A clipboard that another app can change just before any one of the calls made to it, or just after a write.
// Its changes are handled, and time passes, only when the test says so.
function setUp() {
  const world = {
    held: { types: [], text: null },
    changeCount: 7,
    interrupt: {},
    recorded: [],
    sent: [],
    skipped: 0,
    richReads: 0,
  }
  const clock = createTestClock()
  const copy = (text, { types = ["public.utf8-plain-text"], rich } = {}) => {
    world.held = { types, text, rich }
    world.changeCount += 1
  }
  const interrupted = (name, call) => () => {
    const other = world.interrupt[name]
    delete world.interrupt[name]
    other?.()
    return call()
  }
  const copies = createCopies({
    clipboard: {
      changeCount: interrupted("changeCount", () => world.changeCount),
      types: interrupted("types", () => world.held.types),
      readText: interrupted("readText", () => world.held.text),
      readRich: interrupted("readRich", () => {
        world.richReads += 1
        return world.held.rich
      }),
      write: ({ text }, rich) => {
        if (world.refuse) return false
        copy(text, { rich: rich ?? undefined })
        interrupted("afterWrite", () => {})()
        return true
      },
    },
    appInFront: () => ({ id: "org.example.front", name: "Front" }),
    now: () => 100,
    record: (clip, rich) => world.recorded.push({ ...clip, formatting: rich }),
    paste: {
      seconds: 0.1,
      after: clock.after,
      send: () => world.sent.push(world.held.text),
      skip: () => (world.skipped += 1),
    },
  })
  const pass = () => clock.pass(0.1)
  // The watcher looks now and then, so it reports only the latest of several changes
  const notice = () => copies.changed(world.changeCount)
  const texts = () => world.recorded.map(({ text }) => text)
  return { world, copies, copy, pass, notice, texts }
}

test("a copy is recorded with its formatting and the app in front, unless it is private", () => {
  const { world, copy, notice } = setUp()
  copy("copied", { rich: { html: "<b>copied</b>" } })
  notice()
  copy("password", { types: ["public.utf8-plain-text", concealed] })
  notice()
  assert.deepEqual(world.recorded, [
    {
      text: "copied",
      at: 100,
      app: { id: "org.example.front", name: "Front" },
      formatting: { html: "<b>copied</b>" },
    },
  ])
})

for (const step of ["types", "readText", "readRich", "changeCount"]) {
  test(`a private copy that comes before ${step} is called is never recorded, nor is a mix of the two`, () => {
    const { world, copy, notice, texts } = setUp()
    copy("first")
    world.interrupt[step] = () => copy("password", { types: ["public.utf8-plain-text", concealed] })
    notice()
    assert.deepEqual(texts(), [])
    notice()
    assert.deepEqual(texts(), [])
  })

  test(`an ordinary copy that comes before ${step} is called is recorded once, by its own change`, () => {
    const { world, copy, notice, texts } = setUp()
    copy("first")
    world.interrupt[step] = () => copy("second")
    notice()
    assert.deepEqual(texts(), [])
    notice()
    assert.deepEqual(texts(), ["second"])
  })
}

test("a copy that holds no text is not recorded", () => {
  const { copy, notice, texts } = setUp()
  copy(null, { types: ["public.png"] })
  notice()
  assert.deepEqual(texts(), [])
})

test("a clip that can't be put on the clipboard is reported, and nothing is pasted in its place", () => {
  const { world, copies, copy, pass } = setUp()
  copy("copied")
  world.refuse = true
  assert.throws(() => copies.paste(chosen, null), /could not be put on the clipboard/)
  pass()
  assert.deepEqual(world.sent, [])
})

test("a chosen clip is pasted, and recorded as coming from where it was first copied", () => {
  const { world, copies, pass, notice } = setUp()
  copies.paste(chosen, { html: "<b>chosen</b>" })
  notice()
  pass()
  assert.deepEqual(world.sent, ["chosen"])
  assert.deepEqual(world.recorded, [{ ...chosen, at: 100, formatting: undefined }])
})

test("formatting is read from the clipboard for a copy, and not for a pasted clip, which refers to its own", () => {
  const { world, copies, copy, notice } = setUp()
  copies.paste(chosen, { html: "<b>chosen</b>" })
  notice()
  assert.equal(world.richReads, 0)
  copy("copied")
  notice()
  assert.equal(world.richReads, 1)
})

test("a copy after a clip was chosen is not pasted, and is recorded as its own", () => {
  const { world, copies, copy, pass, notice } = setUp()
  copies.paste(chosen, null)
  copy("copied")
  notice()
  pass()
  assert.deepEqual(world.sent, [])
  assert.equal(world.skipped, 1)
  assert.deepEqual(world.recorded, [
    { text: "copied", at: 100, app: { id: "org.example.front", name: "Front" }, formatting: undefined },
  ])
})

test("a private copy while the chosen clip's change is handled is neither pasted nor recorded", () => {
  const { world, copies, copy, pass, notice, texts } = setUp()
  copies.paste(chosen, null)
  world.interrupt.readText = () => copy("password", { types: ["public.utf8-plain-text", concealed] })
  notice()
  notice()
  pass()
  assert.deepEqual(world.sent, [])
  assert.deepEqual(texts(), [])
})

test("a copy after the chosen clip's change was handled is not pasted", () => {
  const { world, copies, copy, pass, notice, texts } = setUp()
  copies.paste(chosen, null)
  notice()
  copy("copied")
  pass()
  notice()
  assert.deepEqual(world.sent, [])
  assert.deepEqual(texts(), ["chosen", "copied"])
  assert.deepEqual(world.recorded[1].app, { id: "org.example.front", name: "Front" })
})

test("a private copy right after the chosen clip was written is neither pasted nor recorded", () => {
  const { world, copies, copy, pass, notice, texts } = setUp()
  world.interrupt.afterWrite = () => copy("password", { types: ["public.utf8-plain-text", concealed] })
  copies.paste(chosen, null)
  notice()
  pass()
  assert.deepEqual(world.sent, [])
  assert.equal(world.skipped, 1)
  assert.deepEqual(texts(), [])
})

test("an ordinary copy right after the chosen clip was written is recorded as its own, and not pasted", () => {
  const { world, copies, copy, pass, notice } = setUp()
  world.interrupt.afterWrite = () => copy("copied")
  copies.paste(chosen, null)
  notice()
  pass()
  assert.deepEqual(world.sent, [])
  assert.deepEqual(world.recorded, [
    { text: "copied", at: 100, app: { id: "org.example.front", name: "Front" }, formatting: undefined },
  ])
})
