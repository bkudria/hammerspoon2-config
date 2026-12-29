"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const {
  activeLayers,
  backlightOf,
  bindingFor,
  createGestureHandler,
  createLayers,
  dialGesture,
  stripOf,
} = require("../out/src/deck/decklayers")

const button = (number) => ({ kind: "button", number })
const dial = (number) => ({ kind: "dial", number })

const level = (reading) => {
  const changes = []
  return { changes, reading: () => reading, change: (by) => changes.push(by), watch: () => {} }
}

const media = { name: "media", when: ({ mode }) => mode === "media", buttons: { 1: { label: "Stop" } } }
const base = {
  name: "base",
  buttons: { 1: { label: "Go" }, 2: { label: "Other" } },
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
  assert.equal(bindingFor([media, base], button(1)).control.label, "Stop")
  assert.equal(bindingFor([media, base], button(2)).control.label, "Other")
  assert.equal(bindingFor([media, base], dial(4)).layer, "base")
  assert.equal(bindingFor([media, base], dial(1)), null)
})

test("a layer that covers the buttons answers for those it lists, and keeps the rest from the layers below", () => {
  const cover = { name: "cover", covers: ["buttons"], buttons: { 2: { label: "Wake" } } }
  assert.equal(bindingFor([cover, base], button(1)), null)
  assert.equal(bindingFor([cover, base], button(2)).control.label, "Wake")
  assert.equal(bindingFor([cover, base], dial(4)).layer, "base")
  assert.equal(bindingFor([base, cover], button(1)).control.label, "Go")
})

test("a layer that covers the dials keeps them from the layers below, and lets the buttons through", () => {
  const cover = { name: "cover", covers: ["dials"] }
  assert.equal(bindingFor([cover, base], dial(4)), null)
  assert.equal(bindingFor([cover, base], button(1)).control.label, "Go")
})

test("the first layer that gives a backlight gives the deck's, and one given as a function is asked each time", () => {
  let screens = 20
  const lit = { name: "lit", backlight: 100 }
  const resting = { name: "resting", backlight: () => screens }
  assert.equal(backlightOf([lit, resting]), 100)
  assert.equal(backlightOf([base, resting]), 20)
  screens = 30
  assert.equal(backlightOf([base, resting]), 30)
  assert.equal(backlightOf([{ name: "off", backlight: 0 }, lit]), 0)
})

test("the backlight is full when no layer gives one", () => {
  assert.equal(backlightOf([media, base]), 100)
})

test("the first layer that gives a strip gives the deck's, and there is none when no layer does", () => {
  const time = () => []
  const meter = () => []
  assert.equal(stripOf([base, { name: "clock", strip: time }, { name: "meter", strip: meter }]), time)
  assert.equal(stripOf([media, base]), null)
})

function gestureHandler(find) {
  const logged = []
  const failures = []
  const { handle, anyHeld } = createGestureHandler(
    find,
    (message) => logged.push(message),
    (message) => failures.push(message),
  )
  return { handle, anyHeld, logged, failures }
}

test("every gesture is logged with the layer and control that answer, or that none does", () => {
  const { handle, logged } = gestureHandler((slot) => bindingFor([base], slot))
  handle(dial(4), "turned right")
  handle(button(1), "pressed")
  handle(button(1), "released")
  handle(button(7), "pressed")
  assert.deepEqual(logged, [
    "dial 4 turned right: Volume, from base",
    "button 1 pressed: Go, from base",
    "button 1 released: Go, from base",
    "button 7 pressed: no layer answers for it",
  ])
})

test("turning a dial moves its level by 5, up to the right and down to the left", () => {
  const volume = level({ value: 50 })
  const { handle } = gestureHandler(() => ({ layer: "base", control: { label: "Volume", level: volume } }))
  handle(dial(4), "turned right")
  handle(dial(4), "turned left")
  assert.deepEqual(volume.changes, [5, -5])
})

test("a press runs once, when the control goes down", () => {
  let presses = 0
  const { handle } = gestureHandler(() => ({ layer: "base", control: { label: "Go", press: () => presses++ } }))
  handle(button(1), "pressed")
  handle(button(1), "released")
  assert.equal(presses, 1)
})

test("a control that is held keeps its meaning until it is released, though the layers change", () => {
  let active = [media, base]
  const { handle, logged } = gestureHandler((slot) => bindingFor(active, slot))
  handle(button(1), "pressed")
  active = [base]
  handle(button(1), "released")
  handle(button(1), "pressed")
  assert.deepEqual(logged, [
    "button 1 pressed: Stop, from media",
    "button 1 released: Stop, from media",
    "button 1 pressed: Go, from base",
  ])
})

test("a control that no layer lists when it is pressed answers to none until it is released", () => {
  let active = []
  const { handle } = gestureHandler((slot) => bindingFor(active, slot))
  handle(dial(4), "pressed")
  active = [base]
  assert.equal(handle(dial(4), "turned right"), null)
  assert.equal(handle(dial(4), "released"), null)
  assert.equal(handle(dial(4), "turned right").layer, "base")
})

test("a control counts as held from its press to its release, whether or not a layer lists it", () => {
  const { handle, anyHeld } = gestureHandler((slot) => bindingFor([base], slot))
  handle(dial(4), "turned right")
  assert.equal(anyHeld(), false)
  handle(button(1), "pressed")
  handle(button(7), "pressed")
  handle(button(1), "released")
  assert.equal(anyHeld(), true)
  handle(button(7), "released")
  assert.equal(anyHeld(), false)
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
  const { handle, failures } = gestureHandler((slot) => ({
    layer: "base",
    control: { label: "Go", press: slot.number === 1 ? press.throws : press.rejects },
  }))
  handle(button(1), "pressed")
  handle(button(2), "pressed")
  await settle()
  assert.deepEqual(failures, [
    "The deck's button 1 (Go) failed: Error: thrown",
    "The deck's button 2 (Go) failed: Error: rejected",
  ])
})

test("a dial's event is a turn when it has a direction, and otherwise a press or a release", () => {
  assert.equal(dialGesture(false, true, false), "turned left")
  assert.equal(dialGesture(true, false, true), "turned right")
  assert.equal(dialGesture(true, false, false), "pressed")
  assert.equal(dialGesture(false, false, false), "released")
})

test("a gesture gives back the binding it went to", () => {
  const { handle } = gestureHandler((slot) => bindingFor([base], slot))
  assert.equal(handle(dial(4), "turned right").control.label, "Volume")
  assert.equal(handle(dial(1), "turned right"), null)
})

test("the active layers follow the state, and say when they change", () => {
  const layers = createLayers([media, base], { app: null, mode: null })
  assert.deepEqual(names(layers.active()), ["base"])
  assert.equal(layers.update({ mode: "media" }), true)
  assert.deepEqual(names(layers.active()), ["media", "base"])
  assert.equal(layers.update({ app: null }), false)
  assert.deepEqual(names(layers.active()), ["media", "base"])
})

test("the layers give the state as it was last updated", () => {
  const layers = createLayers([base], { app: null, mode: null })
  layers.update({ mode: "media" })
  assert.deepEqual(layers.state(), { app: null, mode: "media" })
})

const labelOf = (layers, number) => bindingFor(layers.active(), button(number))?.control.label ?? null
const labelled = (labels) => Object.fromEntries(labels.map((label, index) => [index + 1, { label }]))
// A menu whose buttons are the items of a list
const list = {
  name: "list",
  when: ({ menu }) => menu === "list",
  buttons: ({ items }) => labelled(items),
  covers: ["buttons"],
}

test("a layer that works its buttons out does so from the state as it is when the layer becomes active", () => {
  const layers = createLayers([list, base], { menu: null, items: ["a", "b"] })
  assert.equal(labelOf(layers, 1), "Go")

  layers.update({ menu: "list", items: ["b", "c"] })
  assert.deepEqual(
    [1, 2, 3].map((number) => labelOf(layers, number)),
    ["b", "c", null],
  )
})

test("the buttons that a layer worked out hold while it is active, and are worked out again the next time", () => {
  const layers = createLayers([list, base], { menu: "list", items: ["a", "b"] })
  assert.equal(layers.update({ items: ["b", "a"] }), false)
  assert.deepEqual(
    [1, 2].map((number) => labelOf(layers, number)),
    ["a", "b"],
  )

  layers.update({ menu: null })
  layers.update({ menu: "list" })
  assert.deepEqual(
    [1, 2].map((number) => labelOf(layers, number)),
    ["b", "a"],
  )
})

test("a layer whose buttons can't be worked out has none, and the failure is reported once", () => {
  const failures = []
  const broken = {
    name: "broken",
    buttons: () => {
      throw new Error("no list")
    },
  }
  const layers = createLayers([broken, base], { app: null, mode: null }, (message) => failures.push(message))
  assert.equal(labelOf(layers, 1), "Go")
  layers.update({ mode: "media" })
  assert.equal(failures.length, 1)
  assert.match(failures[0], /broken.*no list/)
})
