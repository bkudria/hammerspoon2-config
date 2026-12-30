"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { createDeck, createDeckInteraction, soon } = require("../out/src/deck/deck")
const { bindingFor, createGestureHandler } = require("../out/src/deck/decklayers")
const { createOwnState } = require("../out/src/deck/ownstate")
const { createTestClock } = require("./support/test-clock")

const button = (number) => ({ kind: "button", number })
const dial = (number) => ({ kind: "dial", number })

// The interaction with a deck whose dial 1 has a level and whose button 1 has none
function interaction() {
  const clock = createTestClock()
  const state = createOwnState(() => {}, clock.now, clock.after)
  const touched = () => state.current().touched
  const turning = () => state.current().turning
  const volume = { label: "Volume", level: { change: () => {} } }
  const base = { name: "base", buttons: { 1: { label: "Go" } }, dials: { 1: volume } }
  const handler = createGestureHandler(
    (slot) => bindingFor([base], slot),
    () => {},
  )
  return { ...createDeckInteraction(handler, state), touched, turning, volume, pass: clock.pass }
}

test("the deck counts as touched for as long as a control is held, and 30 seconds more", () => {
  const { gesture, touched, pass } = interaction()
  gesture(button(1), "pressed")
  gesture(dial(1), "pressed")
  gesture(dial(1), "released")
  pass(30)
  assert.equal(touched(), true)
  gesture(button(1), "released")
  assert.equal(touched(), true)
  pass(30)
  assert.equal(touched(), false)
})

test("a held control that no layer lists counts as a touch too", () => {
  const { gesture, touched, pass } = interaction()
  gesture(button(7), "pressed")
  pass(30)
  assert.equal(touched(), true)
  gesture(button(7), "released")
  pass(30)
  assert.equal(touched(), false)
})

test("touching the strip counts as a touch, and lets go of nothing that is held", () => {
  const { gesture, touchStrip, touched, pass } = interaction()
  touchStrip()
  assert.equal(touched(), true)
  pass(30)
  assert.equal(touched(), false)

  gesture(button(1), "pressed")
  touchStrip()
  pass(30)
  assert.equal(touched(), true)
})

test("a dial counts as turning only when it is turned and has a level", () => {
  const { gesture, turning, volume } = interaction()
  gesture(dial(1), "pressed")
  gesture(dial(2), "turned left")
  assert.equal(turning(), null)
  gesture(dial(1), "turned left")
  assert.equal(turning(), volume)
})

test("a change in the surroundings or in the deck's own state is told, and the layers logged, once they have followed it", () => {
  const clock = createTestClock()
  const told = []
  const logged = []
  const around = {}
  const deck = createDeck(
    [
      { name: "touched", when: ({ touched }) => touched },
      { name: "media", when: ({ mode }) => mode === "media" },
    ],
    {
      surroundings: { app: null, mode: null, sessions: [], sessionsStale: false },
      follow: (onChange) => (around.change = onChange),
      createState: (onChange) => createOwnState(onChange, clock.now, clock.after),
      onUpdate: () => told.push(deck.active().map(({ name }) => name)),
      log: (message) => logged.push(message),
    },
  )
  const { touchStrip } = deck.connect()
  around.change({ mode: "media" })
  touchStrip()
  assert.deepEqual(told, [["media"], ["touched", "media"]])
  assert.deepEqual(logged, ["layers none", "layers media", "layers touched, media"])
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
