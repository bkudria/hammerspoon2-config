"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { apps, actionWhenFrontmost } = require("../out/src/apps")

test("Chrome's key, pressed while Chrome is in front, does what Chrome's file lists for then", () => {
  const press = actionWhenFrontmost(apps.chrome, apps.chrome.bundleID)
  assert.equal(typeof press, "function")
  assert.equal(press, apps.chrome.whenFrontmost)
})

test("an app's key has no action of its own while another app is in front, or none", () => {
  assert.equal(actionWhenFrontmost(apps.chrome, apps.slack.bundleID), null)
  assert.equal(actionWhenFrontmost(apps.chrome, "com.apple.finder"), null)
  assert.equal(actionWhenFrontmost(apps.chrome, null), null)
})

test("only Chrome and iTerm have an action for their key while they are in front", () => {
  const names = Object.keys(apps).filter((name) => actionWhenFrontmost(apps[name], apps[name].bundleID))
  assert.deepEqual(names, ["chrome", "iterm"])
})
