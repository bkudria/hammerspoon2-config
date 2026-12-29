"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  toCurve,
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
  createFader,
  createJournal,
} = require("../out/src/colortemp")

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

test("at the highest event the sun is already above it, and at the lowest already below it", () => {
  assert.equal(whereOnCurve(curve, 6, false), "above golden hour")
  assert.equal(whereOnCurve(curve, -12, false), "below nautical dusk")
})

test("a curve with no events has nowhere to be", () => {
  assert.equal(whereOnCurve(toCurve({}), 0, false), "on a curve with no events")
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

// A clock and a repeating timer that move only when the test says so
function fader() {
  const shown = []
  let time = 1_000_000
  let running = null
  const every = (_, step) => {
    const timer = { step, stop: () => (running = running === timer ? null : running) }
    return (running = timer)
  }
  const { fadeTo, follow } = createFader(
    (kelvin) => shown.push(kelvin),
    every,
    () => time,
  )
  const pass = (seconds) => {
    time += seconds * 1000
    running?.step()
  }
  return { fadeTo, follow, shown, pass, isRunning: () => running !== null }
}

test("a fade of no length is shown at once, with no timer", () => {
  const { fadeTo, shown, isRunning } = fader()
  fadeTo(3000, 0)
  assert.deepEqual(shown, [3000])
  assert.equal(isRunning(), false)
})

test("a fade begins neutral, moves with the time, and stops when it gets there", () => {
  const { fadeTo, shown, pass, isRunning } = fader()
  fadeTo(3000, 5)
  assert.deepEqual(shown, [])
  pass(2.5)
  assertNear(shown[0], 1_000_000 / ((mireds(neutral) + mireds(3000)) / 2), 0.5)
  pass(2.5)
  assert.equal(shown[1], 3000)
  assert.equal(isRunning(), false)
})

test("a fade that interrupts another begins where that one had got to", () => {
  const { fadeTo, shown, pass } = fader()
  fadeTo(3000, 5)
  pass(2.5)
  fadeTo(neutral, 5)
  pass(0)
  assertNear(shown[1], shown[0], 0.001)
})

test("following a temperature leaves a fade to finish there, and otherwise shows it at once", () => {
  const { fadeTo, follow, shown, pass, isRunning } = fader()
  fadeTo(3000, 5)
  follow(2900)
  assert.deepEqual(shown, [])
  pass(5)
  assert.deepEqual(shown, [2900])
  follow(2800)
  assert.deepEqual(shown, [2900, 2800])
  assert.equal(isRunning(), false)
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
