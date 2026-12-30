"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { iconElements } = require("../out/src/deck/icons")

const place = { x: 100, y: 50, size: 40, hex: "#a89984" }
const names = ["sun", "contrast", "speaker", "cross", "question", "bulb", "hourglass", "check"]

// Where an element reaches to on each side, without the width of its lines
function reach({ type, center, radius, coordinates }) {
  if (type === "segments") return { xs: coordinates.map(({ x }) => x), ys: coordinates.map(({ y }) => y) }
  return { xs: [center.x - radius, center.x + radius], ys: [center.y - radius, center.y + radius] }
}

test("an icon is drawn around its place, within its size and in its color", () => {
  for (const name of names) {
    for (const muted of [false, true]) {
      const elements = iconElements(name, { ...place, muted })
      assert.ok(elements.length > 0)
      for (const element of elements) {
        const { xs, ys } = reach(element)
        assert.ok(Math.min(...xs) >= 80 && Math.max(...xs) <= 120, `${name} is within its width`)
        assert.ok(Math.min(...ys) >= 30 && Math.max(...ys) <= 70, `${name} is within its height`)
        assert.equal((element.fillColor ?? element.strokeColor).hex, place.hex)
      }
    }
  }
})

test("the speaker shows whether it is muted, and keeps its body", () => {
  const [body, ...waves] = iconElements("speaker", { ...place, muted: false })
  const [mutedBody, ...cross] = iconElements("speaker", { ...place, muted: true })
  assert.deepEqual(mutedBody, body)
  assert.notDeepEqual(cross, waves)
})

test("each icon is drawn in a way of its own, and the same with nothing said of whether it is muted", () => {
  const drawn = names.map((name) => JSON.stringify(iconElements(name, place)))
  assert.equal(new Set(drawn).size, names.length)
  for (const name of names) assert.deepEqual(iconElements(name, place), iconElements(name, { ...place, muted: false }))
})
