"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { buttonElements } = require("../out/src/deck/deckface")
const { gruvbox } = require("../out/src/deck/gruvbox")
const { sessionsTile } = require("../out/src/deck/sessiontiles")

const session = (id, status) => ({ id, name: `name of ${id}`, status })
const showing = (sessions, style = "dark") => ({ style, turned: null, time: new Date(), deck: { sessions } })

const texts = (elements) => elements.filter(({ type }) => type === "text").map(({ text }) => text)
// The small blocks under the number, which have a place of their own, as the background has not
const marks = (elements) => elements.filter(({ type, frame }) => type === "rectangle" && frame)

test("with no session the tile is blank, as a button with nothing to do is", () => {
  assert.deepEqual(sessionsTile(showing([])), buttonElements(null, "dark"))
})

test("sessions that can't be read show as a dash", () => {
  const tile = sessionsTile(showing(null))
  assert.deepEqual(texts(tile), ["–"])
  assert.deepEqual(marks(tile), [])
  assert.equal(tile[0].fillColor.hex, gruvbox.dark.background)
})

test("the tile shows the number of sessions, and a mark for each in the color of its status", () => {
  const sessions = ["working", "waiting", "done", "error", "idle"].map((status, index) => session(`${index}`, status))
  const tile = sessionsTile(showing(sessions, "light"))
  const { accent, yellow, green, red, faint } = gruvbox.light
  assert.deepEqual(texts(tile), ["5"])
  assert.deepEqual(
    marks(tile).map(({ fillColor }) => fillColor.hex),
    [accent, yellow, green, red, faint],
  )
  assert.equal(tile[0].fillColor.hex, gruvbox.light.background)
})

test("a status that has no color of its own gets the one for idle", () => {
  const [mark] = marks(sessionsTile(showing([session("a", "background")])))
  assert.equal(mark.fillColor.hex, gruvbox.dark.faint)
})

test("the marks sit side by side on the button, however many sessions there are", () => {
  for (const count of [1, 2, 8, 20]) {
    const sessions = Array.from({ length: count }, (_, index) => session(`${index}`, "working"))
    const frames = marks(sessionsTile(showing(sessions))).map(({ frame }) => frame)
    assert.equal(frames.length, count)
    assert.ok(frames[0].x >= 0 && frames.at(-1).x + frames.at(-1).w <= 120, `${count} marks fit`)
    for (const [index, frame] of frames.entries()) {
      assert.ok(frame.w >= 1, `${count} marks can be seen`)
      if (index > 0) assert.ok(frame.x >= frames[index - 1].x + frames[index - 1].w, `${count} marks don't overlap`)
    }
  }
})
