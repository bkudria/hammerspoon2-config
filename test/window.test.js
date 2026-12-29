"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { windowMove } = require("../out/src/window")

const neighbor = { uuid: "neighbor" }

test("a window that fills its screen fills the neighbor too", () => {
  assert.deepEqual(windowMove(true, neighbor), { to: neighbor, fill: true })
})

test("any other window keeps its size on the neighbor", () => {
  assert.deepEqual(windowMove(false, neighbor), { to: neighbor, fill: false })
})

test("a window stays where it is when there is no screen on that side", () => {
  assert.equal(windowMove(true, null), null)
  assert.equal(windowMove(false, null), null)
})
