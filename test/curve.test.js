"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { toCurve, curveTemperature, crossings, whereOnCurve } = require("../out/src/colortemp/curve")
const { neutral } = require("../out/src/colortemp/temperature")

const assertNear = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

const curve = toCurve({ goldenHour: 6500, sunset: 4500, civilDusk: 3400, nauticalDusk: 3000 })
const mireds = (kelvin) => 1_000_000 / kelvin

test("at a solar event the curve gives the temperature named for it", () => {
  assert.equal(curveTemperature(curve, 6), 6500)
  assert.equal(curveTemperature(curve, -0.833), 4500)
  assert.equal(curveTemperature(curve, -6), 3400)
  assert.equal(curveTemperature(curve, -12), 3000)
})

test("above its highest event and below its lowest, the curve holds their temperatures", () => {
  assert.equal(curveTemperature(curve, 60), 6500)
  assert.equal(curveTemperature(curve, -60), 3000)
})

test("between two events the temperature moves evenly in mireds with the sun", () => {
  const halfway = (mireds(4500) + mireds(3400)) / 2
  assertNear(curveTemperature(curve, (-0.833 + -6) / 2), 1_000_000 / halfway, 0.5)

  const quarter = mireds(3400) + (mireds(3000) - mireds(3400)) / 4
  assertNear(curveTemperature(curve, -7.5), 1_000_000 / quarter, 0.5)
})

test("the curve names only the events it needs", () => {
  const night = toCurve({ sunset: 6500, nauticalDusk: 2700 })
  assert.equal(curveTemperature(night, 10), 6500)
  assert.equal(curveTemperature(night, -20), 2700)
})

test("the curve's events can be listed in any order", () => {
  const shuffled = toCurve({ civilDusk: 3400, goldenHour: 6500, nauticalDusk: 3000, sunset: 4500 })
  assert.equal(curveTemperature(shuffled, -3), curveTemperature(curve, -3))
  assert.equal(whereOnCurve(shuffled, -3, false), "between sunset and civil dusk")
})

test("a curve with no events leaves the screens neutral", () => {
  assert.equal(curveTemperature(toCurve({}), -20), neutral)
})

test("as the sun sets it passes the events between two of its heights, in the order it meets them", () => {
  assert.deepEqual(crossings(curve, 0, -7), [
    { event: "sunset", elevation: -0.833, kelvin: 4500 },
    { event: "civil dusk", elevation: -6, kelvin: 3400 },
  ])
})

test("as the sun rises it passes the same events as dawns, in the order it meets them", () => {
  assert.deepEqual(crossings(curve, -7, 0), [
    { event: "civil dawn", elevation: -6, kelvin: 3400 },
    { event: "sunrise", elevation: -0.833, kelvin: 4500 },
  ])
})

test("golden hour is golden hour both ways", () => {
  assert.deepEqual(crossings(curve, 7, 5), [{ event: "golden hour", elevation: 6, kelvin: 6500 }])
  assert.deepEqual(crossings(curve, 5, 7), [{ event: "golden hour", elevation: 6, kelvin: 6500 }])
})

test("the sun passes an event once, when it reaches it, and only the curve's events count", () => {
  assert.deepEqual(
    crossings(curve, -5, -6).map(({ event }) => event),
    ["civil dusk"],
  )
  assert.deepEqual(crossings(curve, -6, -7), [])
  assert.deepEqual(crossings(curve, -13, -19), [])
  assert.deepEqual(crossings(curve, -3, -3), [])
})

test("the sun is between the two events either side of it, named for which way it is going", () => {
  assert.equal(whereOnCurve(curve, -3, false), "between sunset and civil dusk")
  assert.equal(whereOnCurve(curve, -3, true), "between civil dawn and sunrise")
})

test("above the highest event and below the lowest, the sun is past it", () => {
  assert.equal(whereOnCurve(curve, 30, false), "above golden hour")
  assert.equal(whereOnCurve(curve, -30, false), "below nautical dusk")
  assert.equal(whereOnCurve(curve, -30, true), "below nautical dawn")
})

test("at the highest event the sun is already above it, and at the lowest already below it", () => {
  assert.equal(whereOnCurve(curve, 6, false), "above golden hour")
  assert.equal(whereOnCurve(curve, -12, false), "below nautical dusk")
})

test("a curve with no events has nowhere to be", () => {
  assert.equal(whereOnCurve(toCurve({}), 0, false), "on a curve with no events")
})
