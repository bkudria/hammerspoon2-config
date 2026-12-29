"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { createDeckInteraction, createTemporaryValue, soon } = require("../out/src/deck/deck")
const { bindingFor, createGestureHandler } = require("../out/src/deck/decklayers")
const { createTestClock } = require("./support/test-clock")

const button = (number) => ({ kind: "button", number })
const dial = (number) => ({ kind: "dial", number })

test("a temporary value is there until a second after it was last shown", () => {
  const clock = createTestClock()
  let ended = 0
  const temporary = createTemporaryValue(() => ended++, clock.after)
  assert.equal(temporary.current(), null)

  temporary.show("first")
  clock.pass(0.5)
  temporary.show("second")
  clock.pass(0.75)
  assert.equal(temporary.current(), "second")
  assert.equal(ended, 0)

  clock.pass(0.25)
  assert.equal(temporary.current(), null)
  assert.equal(ended, 1)
})

test("what is kept stays past its second, until it is shown without being kept", () => {
  const clock = createTestClock()
  const temporary = createTemporaryValue(() => {}, clock.after)
  temporary.show("held", true)
  clock.pass(1)
  assert.equal(temporary.current(), "held")
  temporary.show("held")
  clock.pass(1)
  assert.equal(temporary.current(), null)
})

test("what is cleared is gone at once, and does not end later", () => {
  const clock = createTestClock()
  let ended = 0
  const temporary = createTemporaryValue(() => ended++, clock.after)
  temporary.show("shown")
  temporary.clear()
  assert.equal(temporary.current(), null)
  clock.pass(1)
  assert.equal(ended, 0)
})

// The interaction with a deck whose dial 1 has a level and whose button 1 has none
function interaction() {
  const clock = createTestClock()
  const touched = createTemporaryValue(() => {}, clock.after)
  const turned = createTemporaryValue(() => {}, clock.after)
  const volume = { label: "Volume", level: { change: () => {} } }
  const base = { name: "base", buttons: { 1: { label: "Go" } }, dials: { 1: volume } }
  const handler = createGestureHandler(
    (slot) => bindingFor([base], slot),
    () => {},
  )
  return { ...createDeckInteraction(handler, touched, turned), touched, turned, volume, pass: clock.pass }
}

test("the deck counts as touched for as long as a control is held, and a second more", () => {
  const { gesture, touched, pass } = interaction()
  gesture(button(1), "pressed")
  gesture(dial(1), "pressed")
  gesture(dial(1), "released")
  pass(1)
  assert.equal(touched.current(), true)
  gesture(button(1), "released")
  assert.equal(touched.current(), true)
  pass(1)
  assert.equal(touched.current(), null)
})

test("a held control that no layer lists counts as a touch too", () => {
  const { gesture, touched, pass } = interaction()
  gesture(button(7), "pressed")
  pass(1)
  assert.equal(touched.current(), true)
  gesture(button(7), "released")
  pass(1)
  assert.equal(touched.current(), null)
})

test("touching the strip counts as a touch, and lets go of nothing that is held", () => {
  const { gesture, touchStrip, touched, pass } = interaction()
  touchStrip()
  assert.equal(touched.current(), true)
  pass(1)
  assert.equal(touched.current(), null)

  gesture(button(1), "pressed")
  touchStrip()
  pass(1)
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
