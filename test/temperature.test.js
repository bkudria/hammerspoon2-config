"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { isMajorStep } = require("../out/src/colortemp/temperature")

test("a change of 10 mireds or more is a major step, in either direction", () => {
  assert.equal(isMajorStep(4000, 1_000_000 / (250 + 10)), true)
  assert.equal(isMajorStep(1_000_000 / (250 + 10), 4000), true)
  assert.equal(isMajorStep(4000, 1_000_000 / (250 + 9.9)), false)
  assert.equal(isMajorStep(4000, 4000), false)
})
