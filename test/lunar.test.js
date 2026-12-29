"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { average, takeLines } = require("../out/src/lunar")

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
