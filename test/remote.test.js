"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { buttonPress, runButton } = require("../out/src/remote")

const { arrowPress } = require("../out/src/arrows")
const { apps } = require("../out/src/apps")

const chrome = apps.chrome.bundleID
const slack = "com.tinyspeck.slackmacgap"

function assertListedPresses(app, names) {
  for (const name of names) {
    const { press } = buttonPress(app.bundleID, name)
    assert.equal(typeof press, "function", name)
    assert.equal(press, app.buttons[name], name)
  }
}

test("each of Chrome's buttons is the press that Chrome's file lists", () => {
  assertListedPresses(apps.chrome, [
    "playpause",
    "tapup",
    "tapdown",
    "tapleft",
    "tapright",
    "back",
    "mute",
    "plus",
    "minus",
    "screen",
  ])
})

test("each of Reeder's buttons is the press that Reeder's file lists", () => {
  assertListedPresses(apps.reeder, ["tapup", "tapdown", "tapleft", "tapright", "back", "screen"])
})

test("Zoom's one button is the press that Zoom's file lists", () => {
  assertListedPresses(apps.zoom, ["back"])
})

test("back means the same in every listed app that gives it no meaning of its own", () => {
  const [emacs, iterm, inSlack] = ["org.gnu.Emacs", "com.googlecode.iterm2", slack].map(
    (bundleID) => buttonPress(bundleID, "back").press,
  )
  assert.equal(typeof emacs, "function")
  assert.equal(iterm, emacs)
  assert.equal(inSlack, emacs)
  for (const app of [apps.chrome, apps.reeder, apps.zoom])
    assert.notEqual(buttonPress(app.bundleID, "back").press, emacs)
})

test("tapdown in Slack means what the down arrow means there", () => {
  const { press } = buttonPress(slack, "tapdown")
  assert.equal(typeof press, "function")
  assert.equal(press, arrowPress(slack, "down"))
})

const zoomRunning = (bundleID) => bundleID === apps.zoom.bundleID
const chromeRunning = (bundleID) => bundleID === chrome

test("while Zoom is running, microphone is the press that Zoom lists for then, whichever app is in front", () => {
  const press = apps.zoom.buttonsWhileRunning?.microphone
  assert.equal(typeof press, "function")
  for (const front of [chrome, apps.zoom.bundleID, "com.apple.finder", null]) {
    assert.deepEqual(buttonPress(front, "microphone", zoomRunning), { press }, `${front}`)
  }
})

test("while Zoom is running, screen is the press that Zoom lists for then, in place of what the app in front lists", () => {
  const press = apps.zoom.buttonsWhileRunning.screen
  assert.equal(typeof press, "function")
  assert.notEqual(press, apps.zoom.buttonsWhileRunning.microphone)
  for (const front of [chrome, apps.reeder.bundleID, apps.zoom.bundleID, "com.apple.finder", null]) {
    assert.deepEqual(buttonPress(front, "screen", zoomRunning), { press }, `${front}`)
  }
})

test("while Zoom is not running, screen is the press that the app in front lists", () => {
  assert.deepEqual(buttonPress(chrome, "screen", chromeRunning), { press: apps.chrome.buttons.screen })
  assert.deepEqual(buttonPress(slack, "screen", chromeRunning), {})
  assert.deepEqual(buttonPress(apps.zoom.bundleID, "screen"), {})
})

test("while Zoom is not running, microphone does nothing", () => {
  assert.deepEqual(buttonPress(chrome, "microphone"), {})
  assert.deepEqual(buttonPress(chrome, "microphone", chromeRunning), {})
})

test("a running app takes only the buttons that it lists for then", () => {
  assert.deepEqual(buttonPress(chrome, "playpause", zoomRunning), { press: apps.chrome.buttons.playpause })
  assert.deepEqual(buttonPress(apps.zoom.bundleID, "back", zoomRunning), { press: apps.zoom.buttons.back })
})

test("power is a button, though no app gives it a meaning", () => {
  for (const front of [chrome, apps.reeder.bundleID, apps.zoom.bundleID, "com.apple.finder"]) {
    assert.deepEqual(buttonPress(front, "power"), {}, front)
    assert.deepEqual(buttonPress(front, "power", zoomRunning), {}, front)
  }
})

test("a button that an app gives no meaning does nothing", () => {
  assert.deepEqual(buttonPress(slack, "playpause"), {})
  assert.deepEqual(buttonPress(slack, "tapleft"), {})
  assert.deepEqual(buttonPress(slack, "tapright"), {})
  for (const name of ["mute", "plus", "minus"]) assert.deepEqual(buttonPress(apps.reeder.bundleID, name), {}, name)
  assert.deepEqual(buttonPress("org.gnu.Emacs", "tapup"), {})
})

test("a button does nothing in an app that is not listed, or that has no bundle ID", () => {
  assert.deepEqual(buttonPress("com.apple.finder", "playpause"), {})
  assert.deepEqual(buttonPress(null, "playpause"), {})
  assert.deepEqual(buttonPress("com.apple.finder", "back"), {})
  assert.deepEqual(buttonPress(null, "back"), {})
})

test("a name that is not a button is an error, whichever app is in front", () => {
  const error = "The remote has no button named volume"
  assert.deepEqual(buttonPress(chrome, "volume"), { error })
  assert.deepEqual(buttonPress(null, "volume"), { error })
})

test("a name that every object has is not a button either", () => {
  assert.deepEqual(buttonPress(chrome, "toString"), { error: "The remote has no button named toString" })
})

test("a press that throws is reported with the name of its button, and does not throw", () => {
  const reports = []
  runButton(
    "playpause",
    () => {
      throw new Error("no such key")
    },
    (message) => reports.push(message),
  )
  assert.deepEqual(reports, ["The remote's playpause button failed: Error: no such key"])
})

test("a press that works reports nothing", () => {
  const reports = []
  let pressed = 0
  runButton(
    "playpause",
    () => pressed++,
    (message) => reports.push(message),
  )
  assert.equal(pressed, 1)
  assert.deepEqual(reports, [])
})
