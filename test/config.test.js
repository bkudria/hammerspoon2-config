"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { hyperPress, menuPress } = require("../out/src/hyper")
const { createDeckInteraction } = require("../out/src/deck/deck")
const {
  activeLayers,
  backlightOf,
  bindingFor,
  createGestureHandler,
  createLayers,
} = require("../out/src/deck/decklayers")
const { createOwnState } = require("../out/src/deck/ownstate")
const { createTestClock } = require("./support/test-clock")

// There is no hs here, so loading the config throws if it starts anything
const loadConfig = () => require("../out/config")

test("loading the config starts nothing, and leaves that to its start function", () => {
  assert.equal(typeof loadConfig().start, "function")
})

test("the config gives the keys that it binds", () => {
  const { hyperKeys } = loadConfig()
  const { menu } = hyperPress(null, "w", hyperKeys.w, false)
  assert.equal(menu.name, "Window")
  assert.equal(menuPress(menu, hyperKeys, "space", []).run.description, "Maximize the window")
})

test("the config gives the layers that the deck starts with", () => {
  const { deckLayers } = loadConfig()
  const state = { dark: true, touched: true, sessions: [] }
  assert.equal(backlightOf(activeLayers(deckLayers, state)), 0)
  assert.equal(backlightOf(activeLayers(deckLayers, { ...state, dark: false })), 100)
})

// The configured deck before the first reading of the sessions, with a way to press button 1 and to give a reading
function configuredDeck() {
  const clock = createTestClock()
  const state = createOwnState(() => layers.update(state.current()), clock.now, clock.after)
  const layers = createLayers(loadConfig().deckLayers, { app: null, mode: null, sessions: null, ...state.current() })
  const answers = (number) => bindingFor(layers.active(), { kind: "button", number }, layers.state())
  const handler = createGestureHandler(
    ({ number }) => answers(number),
    () => {},
  )
  const { gesture } = createDeckInteraction(handler, state)
  const slot = { kind: "button", number: 1 }
  return {
    pressButton1: () => {
      gesture(slot, "pressed")
      gesture(slot, "released")
    },
    read: (sessions) => layers.update({ sessions }),
    label: (number) => answers(number)?.control.label ?? null,
  }
}

const session = (id, status) => ({ id, name: id, folder: id, status })

test("the dash for unknown sessions opens no menu, and the sessions can be reached once they are known", () => {
  const { pressButton1, read, label } = configuredDeck()
  pressButton1()
  assert.equal(label(1), "Sessions")
  read([session("one", "working")])
  assert.equal(label(1), "Sessions")
  pressButton1()
  assert.equal(label(1), "one")
})

test("each session keeps its button through a failed reading and a new order of urgency", () => {
  const { pressButton1, read, label } = configuredDeck()
  read([session("one", "waiting"), session("two", "working")])
  pressButton1()
  assert.deepEqual([label(1), label(2)], ["one", "two"])
  read(null)
  assert.deepEqual([label(1), label(2)], [null, null])
  read([session("one", "working"), session("two", "waiting")])
  assert.deepEqual([label(1), label(2)], ["one", "two"])
})
