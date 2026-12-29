"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { createDeckInteraction, createTemporaryValue, soon } = require("../out/src/deck/deck")
const { bindingFor, createGestureHandler } = require("../out/src/deck/decklayers")

const key = (number) => ({ kind: "key", number })
const dial = (number) => ({ kind: "dial", number })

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

test("a temporary value is there until a second after it was last shown", () => {
  const { running, after, runOut } = timers()
  let ended = 0
  const temporary = createTemporaryValue(after, () => ended++)
  assert.equal(temporary.current(), null)

  temporary.show("first")
  temporary.show("second")
  assert.equal(temporary.current(), "second")
  assert.deepEqual(
    [...running].map(({ seconds }) => seconds),
    [1],
  )

  runOut()
  assert.equal(temporary.current(), null)
  assert.equal(ended, 1)
})

test("what is kept stays past its second, until it is shown without being kept", () => {
  const { after, runOut } = timers()
  const temporary = createTemporaryValue(after, () => {})
  temporary.show("held", true)
  runOut()
  assert.equal(temporary.current(), "held")
  temporary.show("held")
  runOut()
  assert.equal(temporary.current(), null)
})

test("what is cleared is gone at once, and does not end later", () => {
  const { running, after } = timers()
  const temporary = createTemporaryValue(after, () => {})
  temporary.show("shown")
  temporary.clear()
  assert.equal(temporary.current(), null)
  assert.equal(running.size, 0)
})

// The interaction with a deck whose dial 1 has a level and whose key 1 has none
function interaction() {
  const { after, runOut } = timers()
  const touched = createTemporaryValue(after, () => {})
  const turned = createTemporaryValue(after, () => {})
  const volume = { label: "Volume", level: { change: () => {} } }
  const base = { name: "base", keys: { 1: { label: "Go" } }, dials: { 1: volume } }
  const handler = createGestureHandler(
    (slot) => bindingFor([base], slot),
    () => {},
  )
  return { ...createDeckInteraction(handler, touched, turned), touched, turned, volume, runOut }
}

test("the deck counts as touched for as long as a control is held, and a second more", () => {
  const { gesture, touched, runOut } = interaction()
  gesture(key(1), "pressed")
  gesture(dial(1), "pressed")
  gesture(dial(1), "released")
  runOut()
  assert.equal(touched.current(), true)
  gesture(key(1), "released")
  assert.equal(touched.current(), true)
  runOut()
  assert.equal(touched.current(), null)
})

test("a held control that no layer lists counts as a touch too", () => {
  const { gesture, touched, runOut } = interaction()
  gesture(key(7), "pressed")
  runOut()
  assert.equal(touched.current(), true)
  gesture(key(7), "released")
  runOut()
  assert.equal(touched.current(), null)
})

test("touching the strip counts as a touch, and lets go of nothing that is held", () => {
  const { gesture, touchStrip, touched, runOut } = interaction()
  touchStrip()
  assert.equal(touched.current(), true)
  runOut()
  assert.equal(touched.current(), null)

  gesture(key(1), "pressed")
  touchStrip()
  runOut()
  assert.equal(touched.current(), true)
})

test("a dial shows as turned only when it is turned and has a level", () => {
  const { gesture, turned, volume } = interaction()
  gesture(dial(1), "pressed")
  gesture(dial(2), "turned left")
  assert.equal(turned.current(), null)
  gesture(dial(1), "turned left")
  assert.equal(turned.current(), volume)
})

test("what is asked for several times together runs once, and again when it is asked for later", async () => {
  let runs = 0
  const run = soon(
    () => runs++,
    () => {},
  )
  run()
  run()
  assert.equal(runs, 0)
  await settle()
  assert.equal(runs, 1)
  run()
  await settle()
  assert.equal(runs, 2)
})

test("a run that throws is reported, and does not keep the next from running", async () => {
  const failures = []
  const run = soon(
    () => {
      throw new Error("oops")
    },
    (error) => failures.push(error.message),
  )
  run()
  await settle()
  run()
  await settle()
  assert.deepEqual(failures, ["oops", "oops"])
})
