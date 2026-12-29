"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  curveTemperature,
  neutral,
  targetTemperature,
  whitePoint,
  toPlace,
  crossings,
  whereOnCurve,
  isMajorStep,
  fadeTemperature,
  isFadeOver,
  fadeCause,
  fadeSeconds,
} = require("../out/src/colortemp")

const assertNear = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

const curve = { goldenHour: 6500, sunset: 4500, civilDusk: 3400, nauticalDusk: 3000 }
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
  const night = { sunset: 6500, nauticalDusk: 2700 }
  assert.equal(curveTemperature(night, 10), 6500)
  assert.equal(curveTemperature(night, -20), 2700)
})

test("a curve with no events leaves the screens neutral", () => {
  assert.equal(curveTemperature({}, -20), neutral)
})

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

test("a curve with no events has nowhere to be", () => {
  assert.equal(whereOnCurve({}, 0, false), "on a curve with no events")
})

test("a change of 10 mireds or more is a major step, in either direction", () => {
  assert.equal(isMajorStep(4000, 1_000_000 / (250 + 10)), true)
  assert.equal(isMajorStep(1_000_000 / (250 + 10), 4000), true)
  assert.equal(isMajorStep(4000, 1_000_000 / (250 + 9.9)), false)
  assert.equal(isMajorStep(4000, 4000), false)
})

const fade = { fromKelvin: 3000, toKelvin: 6500, start: 1_000_000, seconds: 20 }

test("a fade starts where it came from and ends where it is going", () => {
  assert.equal(fadeTemperature(fade, fade.start), 3000)
  assert.equal(fadeTemperature(fade, fade.start + 20_000), 6500)
  assert.equal(fadeTemperature(fade, fade.start + 60_000), 6500)
  assert.equal(fadeTemperature(fade, fade.start - 5_000), 3000)
})

test("halfway through, a fade is halfway in mireds", () => {
  assertNear(fadeTemperature(fade, fade.start + 10_000), 1_000_000 / ((mireds(3000) + mireds(6500)) / 2), 0.5)
})

test("a fade of no length is already where it is going", () => {
  assert.equal(fadeTemperature({ ...fade, seconds: 0 }, fade.start), 6500)
})

test("a fade is over once its time has passed", () => {
  assert.equal(isFadeOver(fade, fade.start + 19_999), false)
  assert.equal(isFadeOver(fade, fade.start + 20_000), true)
  assert.equal(isFadeOver({ ...fade, seconds: 0 }, fade.start), true)
})

test("the first location after none is a cause to fade, since the curve can be far from neutral by then", () => {
  assert.equal(fadeCause(undefined, true), "located")
})

test("the curve's own minute has no cause to fade, and any other cause stands", () => {
  assert.equal(fadeCause(undefined, false), undefined)
  assert.equal(fadeCause("woke", false), "woke")
  assert.equal(fadeCause("woke", true), "woke")
})

test("a start shows its temperature at once, so that a reload in the evening has no fade from neutral", () => {
  assert.equal(fadeSeconds("started"), 0)
})

test("the curve's own minute is shown at once, and any other cause fades", () => {
  assert.equal(fadeSeconds(undefined), 0)
  assert.equal(fadeSeconds("woke"), 5)
  assert.equal(fadeSeconds("located"), 5)
  assert.equal(fadeSeconds("media mode"), 5)
})
