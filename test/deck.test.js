"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { activeLayers, answerFor, createControls, createLinger, dialGesture } = require("../out/src/deck")

const level = (reading) => {
  const changes = []
  return { changes, reading: () => reading, change: (by) => changes.push(by), watch: () => {} }
}

const media = { name: "media", when: ({ mode }) => mode === "media", keys: { 1: { label: "Stop" } } }
const base = {
  name: "base",
  keys: { 1: { label: "Go" }, 2: { label: "Other" } },
  dials: { 4: { label: "Volume", level: level({ value: 50 }) } },
}

const names = (layers) => layers.map(({ name }) => name)

test("a layer is active when its condition holds, and always when it has none", () => {
  assert.deepEqual(names(activeLayers([media, base], { app: null, mode: "media" })), ["media", "base"])
  assert.deepEqual(names(activeLayers([media, base], { app: null, mode: "normal" })), ["base"])
})

test("a layer whose condition throws is left out and reported, and the rest stay", () => {
  const failures = []
  const broken = {
    name: "broken",
    when: () => {
      throw new Error("oops")
    },
  }
  const active = activeLayers([broken, base], { app: null, mode: null }, (message) => failures.push(message))
  assert.deepEqual(names(active), ["base"])
  assert.deepEqual(failures, ["The condition of the deck's broken layer failed: Error: oops"])
})

test("the first layer that lists a control answers for it, and what it leaves out falls through", () => {
  assert.equal(answerFor([media, base], "key 1").control.label, "Stop")
  assert.equal(answerFor([media, base], "key 2").control.label, "Other")
  assert.equal(answerFor([media, base], "dial 4").layer, "base")
  assert.equal(answerFor([media, base], "dial 1"), null)
})

function controls(find) {
  const logged = []
  const failures = []
  const handle = createControls(
    find,
    (message) => logged.push(message),
    (message) => failures.push(message),
  )
  return { handle, logged, failures }
}

test("every gesture is logged with the layer and control that answer, or that none does", () => {
  const { handle, logged } = controls((slot) => answerFor([base], slot))
  handle("dial 4", "turned right")
  handle("key 1", "pressed")
  handle("key 1", "released")
  handle("key 7", "pressed")
  assert.deepEqual(logged, [
    "dial 4 turned right: Volume, from base",
    "key 1 pressed: Go, from base",
    "key 1 released: Go, from base",
    "key 7 pressed: no layer lists it",
  ])
})

test("turning a dial moves its level by 5, up to the right and down to the left", () => {
  const volume = level({ value: 50 })
  const { handle } = controls(() => ({ layer: "base", control: { label: "Volume", level: volume } }))
  handle("dial 4", "turned right")
  handle("dial 4", "turned left")
  assert.deepEqual(volume.changes, [5, -5])
})

test("a press runs once, when the control goes down", () => {
  let presses = 0
  const { handle } = controls(() => ({ layer: "base", control: { label: "Go", press: () => presses++ } }))
  handle("key 1", "pressed")
  handle("key 1", "released")
  assert.equal(presses, 1)
})

test("a control that is held keeps its meaning until it is released, though the layers change", () => {
  let active = [media, base]
  const { handle, logged } = controls((slot) => answerFor(active, slot))
  handle("key 1", "pressed")
  active = [base]
  handle("key 1", "released")
  handle("key 1", "pressed")
  assert.deepEqual(logged, [
    "key 1 pressed: Stop, from media",
    "key 1 released: Stop, from media",
    "key 1 pressed: Go, from base",
  ])
})

test("a press that throws or rejects is reported", async () => {
  const press = {
    throws: () => {
      throw new Error("thrown")
    },
    rejects: async () => {
      throw new Error("rejected")
    },
  }
  const { handle, failures } = controls((slot) => ({
    layer: "base",
    control: { label: "Go", press: slot === "key 1" ? press.throws : press.rejects },
  }))
  handle("key 1", "pressed")
  handle("key 2", "pressed")
  await settle()
  assert.deepEqual(failures, [
    "The deck's key 1 (Go) failed: Error: thrown",
    "The deck's key 2 (Go) failed: Error: rejected",
  ])
})

test("a dial's event is a turn when it has a direction, and otherwise a press or a release", () => {
  assert.equal(dialGesture(false, true, false), "turned left")
  assert.equal(dialGesture(true, false, true), "turned right")
  assert.equal(dialGesture(true, false, false), "pressed")
  assert.equal(dialGesture(false, false, false), "released")
})

test("a gesture gives back the answer it went to", () => {
  const { handle } = controls((slot) => answerFor([base], slot))
  assert.equal(handle("dial 4", "turned right").control.label, "Volume")
  assert.equal(handle("dial 1", "turned right"), null)
})

// Timers that run out only when the test says so
function timers() {
  const running = new Set()
  const after = (seconds, end) => {
    const timer = { seconds, end, stop: () => running.delete(timer) }
    running.add(timer)
    return timer
  }
  const runOut = () => {
    const due = [...running]
    for (const timer of due) {
      running.delete(timer)
      timer.end()
    }
  }
  return { running, after, runOut }
}

test("what lingers is there until a second after it was last shown", () => {
  const { running, after, runOut } = timers()
  let ended = 0
  const linger = createLinger(after, () => ended++)
  assert.equal(linger.current(), null)

  linger.show("first")
  linger.show("second")
  assert.equal(linger.current(), "second")
  assert.deepEqual(
    [...running].map(({ seconds }) => seconds),
    [1],
  )

  runOut()
  assert.equal(linger.current(), null)
  assert.equal(ended, 1)
})

test("what is kept stays past its second, until it is shown without being kept", () => {
  const { after, runOut } = timers()
  const linger = createLinger(after, () => {})
  linger.show("held", true)
  runOut()
  assert.equal(linger.current(), "held")
  linger.show("held")
  runOut()
  assert.equal(linger.current(), null)
})

test("what is cleared is gone at once, and does not end later", () => {
  const { running, after } = timers()
  const linger = createLinger(after, () => {})
  linger.show("shown")
  linger.clear()
  assert.equal(linger.current(), null)
  assert.equal(running.size, 0)
})
