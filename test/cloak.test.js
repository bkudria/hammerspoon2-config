"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { cloakResponse, isInUse, mayCloak, windowToActivate } = require("../out/src/cloak")

const oled = { uuid: "oled" }
const other = { uuid: "other" }

test("a screen is in use while it holds the focused window", () => {
  assert.equal(isInUse(oled, { focused: oled, pointer: other }), true)
})

test("a screen is in use while it holds the pointer", () => {
  assert.equal(isInUse(oled, { focused: other, pointer: oled }), true)
})

test("a screen is not in use while the focused window and the pointer are elsewhere", () => {
  assert.equal(isInUse(oled, { focused: other, pointer: other }), false)
})

test("a screen is not in use when no window has focus and the pointer is on no screen", () => {
  assert.equal(isInUse(oled, { focused: null, pointer: null }), false)
})

const elsewhere = { focused: other, pointer: other }

test("a screen that is not in use may be cloaked in normal mode", () => {
  assert.equal(mayCloak(oled, elsewhere, "normal"), true)
})

test("a screen in use may not be cloaked", () => {
  assert.equal(mayCloak(oled, { focused: other, pointer: oled }, "normal"), false)
})

test("no screen may be cloaked in media mode", () => {
  assert.equal(mayCloak(oled, elsewhere, "media"), false)
})

test("a screen that is not in use may be cloaked when no mode was ever chosen", () => {
  assert.equal(mayCloak(oled, elsewhere, null), true)
})

const free = () => "free"
const kept = () => "kept visible"
const disconnected = () => "disconnected"

test("the end of the wait covers a free screen", () => {
  assert.deepEqual(cloakResponse("wait ended", false, free), { cover: "fade in", restartWait: false })
})

test("the end of the wait leaves a screen alone that is covered, kept visible or disconnected", () => {
  const nothing = { cover: "leave", restartWait: false }
  assert.deepEqual(cloakResponse("wait ended", true, free), nothing)
  assert.deepEqual(cloakResponse("wait ended", false, kept), nothing)
  assert.deepEqual(cloakResponse("wait ended", false, disconnected), nothing)
})

test("the cloak key covers a free screen, and restarts the wait", () => {
  assert.deepEqual(cloakResponse("cloak key", false, free), { cover: "fade in", restartWait: true })
})

test("the cloak key only restarts the wait when the screen is covered, kept visible or disconnected", () => {
  const onlyWait = { cover: "leave", restartWait: true }
  assert.deepEqual(cloakResponse("cloak key", true, free), onlyWait)
  assert.deepEqual(cloakResponse("cloak key", false, kept), onlyWait)
  assert.deepEqual(cloakResponse("cloak key", false, disconnected), onlyWait)
})

for (const event of ["uncloak key", "cover clicked", "media mode"]) {
  test(`the ${event} uncovers the screen without looking at its use, and restarts the wait`, () => {
    const unreadable = () => assert.fail("looked at the use of the screen")
    assert.deepEqual(cloakResponse(event, true, unreadable), { cover: "fade out", restartWait: true })
    assert.deepEqual(cloakResponse(event, false, unreadable), { cover: "leave", restartWait: true })
  })
}

for (const event of ["windows settled", "screens changed"]) {
  test(`${event}: a screen to keep visible is uncovered, and the wait restarts`, () => {
    assert.deepEqual(cloakResponse(event, true, kept), { cover: "fade out", restartWait: true })
    assert.deepEqual(cloakResponse(event, false, kept), { cover: "leave", restartWait: true })
  })

  test(`${event}: a free screen that is not covered is left alone, and the wait goes on`, () => {
    assert.deepEqual(cloakResponse(event, false, free), { cover: "leave", restartWait: false })
  })
}

test("windows settled: a free screen stays covered, and the wait goes on", () => {
  assert.deepEqual(cloakResponse("windows settled", true, free), { cover: "leave", restartWait: false })
})

test("screens changed: the cover of a free screen is replaced, to fit where the screen is now", () => {
  assert.deepEqual(cloakResponse("screens changed", true, free), { cover: "replace", restartWait: false })
})

test("screens changed: the cover of a disconnected screen is removed", () => {
  assert.deepEqual(cloakResponse("screens changed", true, disconnected), { cover: "remove", restartWait: false })
  assert.deepEqual(cloakResponse("screens changed", false, disconnected), { cover: "leave", restartWait: false })
})

test("started covered: the cover of a free screen is put back at once", () => {
  assert.deepEqual(cloakResponse("started covered", false, free), { cover: "put back", restartWait: false })
})

test("started covered: a screen that is kept visible or disconnected is left alone", () => {
  const nothing = { cover: "leave", restartWait: false }
  assert.deepEqual(cloakResponse("started covered", false, kept), nothing)
  assert.deepEqual(cloakResponse("started covered", false, disconnected), nothing)
})

const windowOn = (screen, x, w) => ({ screen, frame: { x, y: 0, w, h: 100 } })
const click = { x: 150, y: 50 }

test("a click activates the frontmost of the windows under the pointer", () => {
  const beside = windowOn(oled, 0, 100)
  const front = windowOn(oled, 100, 100)
  const behind = windowOn(oled, 0, 200)
  assert.equal(windowToActivate([beside, front, behind], oled, click), front)
})

test("a click beside every window activates the frontmost one on the screen", () => {
  const elsewhere = windowOn(other, 500, 100)
  const front = windowOn(oled, 0, 100)
  const behind = windowOn(oled, 0, 50)
  assert.equal(windowToActivate([elsewhere, front, behind], oled, click), front)
})

test("a click activates a window under the pointer that is mostly on another screen", () => {
  const front = windowOn(oled, 0, 100)
  const straddling = windowOn(other, 100, 500)
  assert.equal(windowToActivate([front, straddling], oled, click), straddling)
})

test("a window ends just before its right and bottom edges", () => {
  const left = windowOn(oled, 0, 100)
  const right = windowOn(oled, 100, 100)
  assert.equal(windowToActivate([left, right], oled, { x: 100, y: 50 }), right)
  assert.equal(windowToActivate([left, right], oled, { x: 100, y: 100 }), left)
})

test("a click activates nothing when the screen holds no window", () => {
  assert.equal(windowToActivate([windowOn(other, 500, 100)], oled, click), null)
  assert.equal(windowToActivate([{ screen: null, frame: null }], oled, click), null)
})
