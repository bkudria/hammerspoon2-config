"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { isConsole, windowBehind } = require("../out/src/console")

const hammerspoon = 1
const cover = { pid: hammerspoon, isStandard: false }
const terminal = { pid: 2, isStandard: true }
const browser = { pid: 3, isStandard: true }

test("the console is Hammerspoon 2's window titled Console", () => {
  assert.equal(isConsole({ pid: hammerspoon, title: "Console" }, hammerspoon), true)
})

test("another of Hammerspoon 2's windows is not the console", () => {
  assert.equal(isConsole({ pid: hammerspoon, title: "Settings" }, hammerspoon), false)
  assert.equal(isConsole({ pid: hammerspoon, title: null }, hammerspoon), false)
})

test("another app's window titled Console is not the console", () => {
  assert.equal(isConsole({ pid: 2, title: "Console" }, hammerspoon), false)
})

test("the window behind the console is the one in front of the others", () => {
  assert.equal(windowBehind([terminal, browser], hammerspoon), terminal)
})

test("the window behind the console is not one of Hammerspoon 2's own", () => {
  const settings = { pid: hammerspoon, isStandard: true }

  assert.equal(windowBehind([cover, settings, browser], hammerspoon), browser)
})

test("the window behind the console is a standard window, not a panel in front of it", () => {
  const panel = { pid: 2, isStandard: false }

  assert.equal(windowBehind([panel, browser, terminal], hammerspoon), browser)
})

test("no window is behind the console when Hammerspoon 2 has the only windows", () => {
  assert.equal(windowBehind([cover], hammerspoon), null)
})
