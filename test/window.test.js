"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { windowMove } = require("../out/src/window")

const screen = { x: 0, y: 25, w: 1600, h: 975 }
const neighbor = { uuid: "neighbor" }

test("a window that fills its screen fills the neighbor too", () => {
  assert.deepEqual(windowMove({ ...screen }, screen, neighbor), { to: neighbor, fill: true })
})

test("a window that differs from its screen in place or size keeps its size on the neighbor", () => {
  for (const difference of [{ x: 10 }, { y: 35 }, { w: 800 }, { h: 500 }]) {
    assert.deepEqual(windowMove({ ...screen, ...difference }, screen, neighbor), { to: neighbor, fill: false })
  }
})

test("a window stays where it is when there is no screen on that side", () => {
  assert.equal(windowMove(screen, screen, null), null)
})
