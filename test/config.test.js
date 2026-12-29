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
  dialNumbers,
  stripOf,
} = require("../out/src/deck/decklayers")
const { blank, clock, turningMeter } = require("../out/src/deck/deckface")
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

// The configured deck before the first reading of the sessions, with ways to use it and to see what it shows
function configuredDeck() {
  const { now, after, pass } = createTestClock()
  const state = createOwnState(() => layers.update(state.current()), now, after)
  const layers = createLayers(loadConfig().deckLayers, { app: null, mode: null, sessions: null, ...state.current() })
  const answers = (slot) => bindingFor(layers.active(), slot, layers.state())
  const handler = createGestureHandler(answers, () => {})
  const { gesture } = createDeckInteraction(handler, state)
  const slot = { kind: "button", number: 1 }
  return {
    pressButton1: () => {
      gesture(slot, "pressed")
      gesture(slot, "released")
    },
    read: (sessions) => layers.update({ sessions }),
    label: (number) => answers({ kind: "button", number })?.control.label ?? null,
    dialLabels: () => dialNumbers.map((number) => answers({ kind: "dial", number })?.control.label ?? null),
    turnDial4: () => gesture({ kind: "dial", number: 4 }, "turned right"),
    // The strip is null when it shows the meter above each dial
    shown: () => ({ backlight: backlightOf(layers.active()), strip: stripOf(layers.active()) }),
    power: state.power,
    nudge: state.nudge,
    pass,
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

// With the screens' levels unknown, as they are here
const light = { dark: 0, quiet: 44, resting: 50, full: 100 }

test("a quiet deck shows the clock, and a nudge raises its light but leaves the clock", () => {
  const { shown, nudge, pass } = configuredDeck()
  assert.deepEqual(shown(), { backlight: light.quiet, strip: clock })
  nudge()
  assert.deepEqual(shown(), { backlight: light.resting, strip: clock })
  pass(5)
  assert.deepEqual(shown(), { backlight: light.quiet, strip: clock })
})

test("turning a dial wakes a quiet deck and shows its meter, then the deck rests until it is quiet again", () => {
  const { shown, turnDial4, pass } = configuredDeck()
  turnDial4()
  assert.deepEqual(shown(), { backlight: light.full, strip: turningMeter })
  pass(1)
  assert.deepEqual(shown(), { backlight: light.full, strip: null })
  pass(29)
  assert.deepEqual(shown(), { backlight: light.resting, strip: null })
  pass(90)
  assert.deepEqual(shown(), { backlight: light.quiet, strip: clock })
})

test("a nudge doesn't lower the light of a deck that was just touched", () => {
  const { shown, pressButton1, nudge } = configuredDeck()
  pressButton1()
  nudge()
  assert.equal(shown().backlight, light.full)
})

test("a dark deck stays blank whatever happens to it, with no button but with its dials", () => {
  const { shown, label, dialLabels, turnDial4, pressButton1, read, power, nudge } = configuredDeck()
  const dials = ["Brightness", "Contrast", null, "Volume"]
  read([session("one", "waiting")])
  pressButton1()
  assert.equal(label(1), "one")
  assert.deepEqual(dialLabels(), dials)

  power({ locked: true })
  nudge()
  turnDial4()
  assert.deepEqual(shown(), { backlight: light.dark, strip: blank })
  assert.equal(label(1), null)
  assert.deepEqual(dialLabels(), dials)
})
