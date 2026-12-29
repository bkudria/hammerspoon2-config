"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { average, createOutputReader, takeLines } = require("../out/src/deck/lunar")

const displays = JSON.stringify({
  "serial-1": { name: "One", brightness: 60, contrast: 80 },
  "serial-2": { name: "Two", brightness: 41, contrast: 70 },
})

test("screens that differ read as their average, in whole numbers", () => {
  assert.equal(average(displays, "brightness"), 51)
  assert.equal(average(displays, "contrast"), 75)
})

test("no screens, or none with the property, give no value", () => {
  assert.equal(average("{}", "brightness"), null)
  assert.equal(average('{"serial-1":{"name":"One"}}', "brightness"), null)
})

test("output that does not describe screens is an error", () => {
  assert.throws(() => average("Lunar is not running", "brightness"))
  assert.throws(() => average("null", "brightness"), /unexpected/)
})

test("lines are taken whole, and the start of the next one is kept for later", () => {
  assert.deepEqual(takeLines('{"bri' + 'ghtness": 1}\n{"contrast": 0.5}\n{"vol'), {
    lines: ['{"brightness": 1}', '{"contrast": 0.5}'],
    rest: '{"vol',
  })
})

test("each property that whole lines name is reported once for each piece of output", () => {
  const changed = []
  const read = createOutputReader(
    () => {},
    (property) => changed.push(property),
  )

  read('{"brightness": 1}\n{"brightness": 0.9}\n{"volume": 1}\n{"contr')
  assert.deepEqual(changed, ["brightness"])

  read('ast": 0.5}\n')
  assert.deepEqual(changed, ["brightness", "contrast"])
})
