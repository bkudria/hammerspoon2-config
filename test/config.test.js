"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { hyperPress, menuPress } = require("../out/src/hyper")
const { activeLayers, backlightOf } = require("../out/src/deck/decklayers")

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
