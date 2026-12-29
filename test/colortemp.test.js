"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  targetTemperature,
  whitePoint,
  toPlace,
  fadeCause,
  fadeSeconds,
  createJournal,
} = require("../out/src/colortemp/colortemp")
const { toCurve } = require("../out/src/colortemp/curve")
const { neutral } = require("../out/src/colortemp/temperature")

const assertNear = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

const curve = toCurve({ goldenHour: 6500, sunset: 4500, civilDusk: 3400, nauticalDusk: 3000 })

test("normal mode follows the curve, and so does no mode at all", () => {
  assert.equal(targetTemperature("normal", curve, -12), 3000)
  assert.equal(targetTemperature(null, curve, -12), 3000)
})

test("media mode leaves the screens neutral whatever the sun is doing", () => {
  assert.equal(targetTemperature("media", curve, -12), neutral)
})

test("neutral leaves every channel untouched", () => {
  assert.deepEqual(whitePoint(neutral), { red: 1, green: 1, blue: 1 })
})

test("a warm white keeps red whole and takes the most from blue", () => {
  const warm = whitePoint(3000)
  assert.equal(warm.red, 1)
  assertNear(warm.green, 0.7, 0.05)
  assertNear(warm.blue, 0.44, 0.05)
})

test("the warmer the white, the less green and blue", () => {
  const warmer = whitePoint(2000)
  const warm = whitePoint(3000)
  assert.ok(warmer.green < warm.green && warmer.blue < warm.blue)
})

test("a temperature above neutral leaves the screens neutral, and none goes below black", () => {
  assert.deepEqual(whitePoint(10_000), { red: 1, green: 1, blue: 1 })
  const coldest = whitePoint(1000)
  assert.ok(coldest.green >= 0 && coldest.blue >= 0)
})

test("a saved place with a latitude and a longitude is read as that place", () => {
  assert.deepEqual(toPlace({ latitude: 51.5, longitude: -0.1 }), { latitude: 51.5, longitude: -0.1 })
})

test("anything else saved is read as no place", () => {
  for (const value of [
    null,
    undefined,
    "London",
    {},
    { latitude: 51.5 },
    { latitude: "51.5", longitude: 0 },
    { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: 181 },
  ]) {
    assert.equal(toPlace(value), null, JSON.stringify(value))
  }
})

test("the first location after none is a cause to fade, since the curve can be far from neutral by then", () => {
  assert.deepEqual(fadeCause(undefined, true), { event: "location" })
})

test("the curve's own minute has no cause to fade, and any other cause stands", () => {
  assert.equal(fadeCause(undefined, false), undefined)
  assert.deepEqual(fadeCause({ event: "wake" }, false), { event: "wake" })
  assert.deepEqual(fadeCause({ event: "wake" }, true), { event: "wake" })
})

test("a start shows its temperature at once, so that a reload in the evening has no fade from neutral", () => {
  assert.equal(fadeSeconds({ event: "start" }), 0)
})

test("the curve's own minute is shown at once, and any other cause fades", () => {
  assert.equal(fadeSeconds(undefined), 0)
  assert.equal(fadeSeconds({ event: "wake" }), 5)
  assert.equal(fadeSeconds({ event: "location" }), 5)
  assert.equal(fadeSeconds({ event: "mode", mode: "media" }), 5)
})

function journal() {
  const logged = []
  return { logged, ...createJournal(curve, (message) => logged.push(message)) }
}

const evening = { elevation: -3, rising: false }

test("an update with a cause is logged with how it is shown and where the sun is", () => {
  const { logged, note } = journal()
  note({ cause: { event: "start" }, kelvin: 4000, sun: evening })
  note({ cause: { event: "wake" }, kelvin: 4000, sun: evening })
  assert.deepEqual(logged, [
    "started: 4000K at once; sun -3°, between sunset and civil dusk",
    "woke: 4000K over 5 s; sun -3°, between sunset and civil dusk",
  ])
})

test("each cause is logged in words, and a change of mode by the mode it is now", () => {
  const { logged, note } = journal()
  const causes = [
    { event: "start" },
    { event: "wake" },
    { event: "location" },
    { event: "mode", mode: "media" },
    { event: "mode", mode: null },
  ]
  for (const cause of causes) note({ cause, kelvin: 4000, sun: evening })
  assert.deepEqual(
    logged.map((message) => message.split(":")[0]),
    ["started", "woke", "located", "media mode", "no mode"],
  )
})

test("the curve's own minutes are logged once they add up to a major step", () => {
  const { logged, note } = journal()
  note({ kelvin: 4000, sun: evening })
  note({ kelvin: 3950, sun: evening })
  note({ kelvin: 3800, sun: { elevation: -3.26, rising: false } })
  assert.deepEqual(logged, [
    "4000K; sun -3°, between sunset and civil dusk",
    "3800K; sun -3.3°, between sunset and civil dusk",
  ])
})

test("each event that the sun reached since the last update is logged, unless its last height was forgotten", () => {
  const { logged, note, forgetSun } = journal()
  const night = { elevation: -7, rising: false }
  note({ cause: { event: "start" }, kelvin: 4000, sun: evening })
  note({ kelvin: 4000, sun: night })
  assert.deepEqual(logged.slice(1), ["sun reached civil dusk (-6°), where the curve is 3400K"])

  forgetSun()
  note({ kelvin: 4000, sun: evening })
  assert.equal(logged.length, 2)
})
