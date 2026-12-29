"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  backlight,
  dialView,
  drawings,
  buttonElements,
  stripElements,
  touchedDial,
} = require("../out/src/deck/deckface")

const level = (reading) => ({ reading: () => reading, change: () => {}, watch: () => {} })

test("the strip shows the name, number and bar of a level", () => {
  assert.deepEqual(dialView({ label: "Volume", level: level({ value: 37.5 }) }), {
    label: "Volume",
    text: "38",
    filled: 0.375,
    muted: false,
  })
})

test("the strip says that a level is muted, and keeps its bar", () => {
  const view = dialView({ label: "Volume", level: level({ value: 40, muted: true }) })
  assert.deepEqual(view, { label: "Volume", text: "Muted", filled: 0.4, muted: true })
})

test("the strip shows a dash for a level with no reading", () => {
  assert.deepEqual(dialView({ label: "Volume", level: level(null) }), {
    label: "Volume",
    text: "–",
    filled: 0,
    muted: false,
  })
})

test("a dial without a level shows its name alone, and no dial shows nothing", () => {
  assert.deepEqual(dialView({ label: "Zoom" }), { label: "Zoom", text: "", filled: null, muted: false })
  assert.equal(dialView(null), null)
})

test("the resting backlight is the brightness and the contrast of the screens multiplied, from 10 to 50", () => {
  const at = (brightness, contrast) => backlight({ value: brightness }, { value: contrast })
  assert.equal(at(100, 80), 50)
  assert.equal(at(60, 60), 22)
  assert.equal(at(20, 40), 10)
  assert.equal(at(100, 100), 50)
})

test("a backlight with no contrast known goes by brightness alone, and with no brightness is the highest", () => {
  assert.equal(backlight({ value: 60 }, null), 30)
  assert.equal(backlight(null, { value: 20 }), 50)
})

test("a touch belongs to the dial below it", () => {
  assert.deepEqual([0, 199, 200, 799, 800].map(touchedDial), [1, 1, 2, 4, 4])
})

const texts = (elements) => elements.filter(({ type }) => type === "text").map(({ text }) => text)
const volume = { label: "Volume", level: level({ value: 40 }) }

test("the strip has a part for each dial, and a dial with no control has only the background", () => {
  const parts = stripElements([volume, null, null, { label: "Zoom" }], null, "dark")
  assert.deepEqual(parts.map(texts), [["Volume", "40"], [], [], ["Zoom", ""]])
})

test("one meter fills the whole strip, each part drawing its own quarter of it", () => {
  const parts = stripElements([null, null, null, volume], volume, "dark")
  assert.deepEqual(parts.map(texts), Array(4).fill(["Volume", "40"]))
  const lefts = parts.map((elements) => elements.find(({ type }) => type === "text").frame.x)
  assert.deepEqual(
    lefts.map((left) => lefts[0] - left),
    [0, 200, 400, 600],
  )
})

test("a button with a control shows its label, and one without is black in either style", () => {
  assert.deepEqual(texts(buttonElements({ label: "Media test" }, "light")), ["Media test"])
  assert.deepEqual(buttonElements(null, "light"), buttonElements(null, "dark"))
  assert.equal(buttonElements(null, "light")[0].fillColor.hex, "#000000")
})

test("the background follows the style, as gruvbox has it: soft when dark, and hard when light", () => {
  const background = (style) => buttonElements({ label: "Go" }, style)[0].fillColor.hex
  assert.equal(background("dark"), "#32302f")
  assert.equal(background("light"), "#f9f5d7")
})

test("each slot is drawn with its own control", () => {
  const controls = { "dial 2": { label: "Volume" }, "button 1": { label: "First" }, "button 8": { label: "Last" } }
  const drawn = drawings(({ kind, number }) => controls[`${kind} ${number}`] ?? null, null, "dark")
  assert.deepEqual(
    drawn.map(({ slot }) => `${slot.kind} ${slot.number}`),
    [1, 2, 3, 4].map((number) => `dial ${number}`).concat([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `button ${number}`)),
  )
  const labelled = drawn.flatMap(({ slot, elements }) =>
    elements.filter(({ text }) => text).map(({ text }) => [`${slot.kind} ${slot.number}`, text]),
  )
  assert.deepEqual(labelled, [
    ["dial 2", "Volume"],
    ["button 1", "First"],
    ["button 8", "Last"],
  ])
})
