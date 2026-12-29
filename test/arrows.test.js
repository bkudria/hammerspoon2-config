"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { arrowPress } = require("../out/src/arrows")

const chrome = "com.google.Chrome"
const iterm = "com.googlecode.iterm2"

test("Chrome gives left and right a meaning each", () => {
  const left = arrowPress(chrome, "left")
  const right = arrowPress(chrome, "right")
  assert.equal(typeof left, "function")
  assert.equal(typeof right, "function")
  assert.notEqual(left, right)
})

test("an arrow that an app gives no meaning does nothing", () => {
  assert.equal(arrowPress(chrome, "up"), null)
  assert.equal(arrowPress(chrome, "down"), null)
})

test("an arrow does nothing in an app that has no arrows at all", () => {
  assert.equal(arrowPress("com.reederapp.5.macOS", "left"), null)
  assert.equal(arrowPress("org.gnu.Emacs", "down"), null)
})

test("an arrow does nothing in an app that is not listed, or that has no bundle ID", () => {
  assert.equal(arrowPress("com.apple.finder", "left"), null)
  assert.equal(arrowPress(null, "left"), null)
})

test("left and right mean in iTerm what they mean in Chrome", () => {
  assert.equal(arrowPress(iterm, "left"), arrowPress(chrome, "left"))
  assert.equal(arrowPress(iterm, "right"), arrowPress(chrome, "right"))
})

test("Slack gives all four arrows a meaning each", () => {
  const slack = "com.tinyspeck.slackmacgap"
  const presses = ["left", "right", "up", "down"].map((direction) => arrowPress(slack, direction))
  for (const press of presses) assert.equal(typeof press, "function")
  assert.equal(new Set(presses).size, 4)
})
