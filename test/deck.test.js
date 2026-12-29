"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { createDeckInteraction, soon } = require("../out/src/deck/deck")
const { bindingFor, createGestureHandler, createLayers } = require("../out/src/deck/decklayers")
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

// The interaction with a deck whose button 1 opens a menu, which lists buttons 1 and 2 and covers the rest.
// As on the real deck, the layers learn of a change only when the state tells of it.
function menuInteraction() {
  const clock = createTestClock()
  const state = createOwnState(() => layers.update(state.current()), clock.now, clock.after)
  const pressed = []
  const press = (name) => () => pressed.push(name)
  const base = {
    name: "base",
    buttons: { 1: { label: "Sessions", opens: "sessions" }, 3: { label: "Other", press: press("other") } },
    dials: { 1: { label: "Volume", level: { change: () => {} } } },
  }
  const menu = {
    name: "menu",
    when: (deck) => deck.menu === "sessions",
    buttons: { 1: { label: "First", press: press("first") }, 2: { label: "Second", press: press("second") } },
    covers: ["buttons"],
  }
  const layers = createLayers([menu, base], state.current())
  const handler = createGestureHandler(
    (slot) => bindingFor(layers.active(), slot, layers.state()),
    () => {},
  )
  const { gesture } = createDeckInteraction(handler, state)
  const tap = (slot) => {
    gesture(slot, "pressed")
    gesture(slot, "released")
  }
  return { gesture, tap, open: () => state.current().menu, pressed, passWithTimersLate: clock.passWithTimersLate }
}

test("pressing a button that names a menu opens it, and letting go leaves it open", () => {
  const { gesture, open } = menuInteraction()
  assert.equal(open(), null)
  gesture(button(1), "pressed")
  assert.equal(open(), "sessions")
  gesture(button(1), "released")
  assert.equal(open(), "sessions")
})

test("with a menu open, pressing one of its buttons does what the button does and leaves the menu open", () => {
  const { tap, open, pressed } = menuInteraction()
  tap(button(1))
  tap(button(2))
  tap(button(2))
  assert.deepEqual(pressed, ["second", "second"])
  assert.equal(open(), "sessions")
})

test("with a menu open, the button that opened it is the menu's", () => {
  const { tap, open, pressed } = menuInteraction()
  tap(button(1))
  tap(button(1))
  assert.deepEqual(pressed, ["first"])
  assert.equal(open(), "sessions")
})

test("with a menu open, a button that it doesn't list only closes it", () => {
  const { tap, open, pressed } = menuInteraction()
  tap(button(1))
  tap(button(3))
  assert.deepEqual(pressed, [])
  assert.equal(open(), null)

  tap(button(3))
  assert.deepEqual(pressed, ["other"])
  assert.equal(open(), null)
})

test("the dials leave an open menu open", () => {
  const { gesture, tap, open } = menuInteraction()
  tap(button(1))
  tap(dial(1))
  gesture(dial(1), "turned right")
  assert.equal(open(), "sessions")
})

test("a menu whose minute has passed answers to no press, even when its timer is late", () => {
  const { tap, open, pressed, passWithTimersLate } = menuInteraction()
  tap(button(1))
  passWithTimersLate(61)
  tap(button(1))
  assert.deepEqual(pressed, [])
  assert.equal(open(), "sessions")
})

test("a button held in a menu keeps the menu open, however late the timers are", () => {
  const { gesture, tap, open, pressed, passWithTimersLate } = menuInteraction()
  tap(button(1))
  gesture(button(2), "pressed")
  passWithTimersLate(61)
  gesture(button(2), "released")
  assert.equal(open(), "sessions")
  assert.deepEqual(pressed, ["second"])
})
