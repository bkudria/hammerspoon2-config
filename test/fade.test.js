"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { fadeTemperature, isFadeOver, createFader } = require("../out/src/colortemp/fade")
const { neutral } = require("../out/src/colortemp/temperature")
const { createTestClock } = require("./support/test-clock")

const assertNear = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

const mireds = (kelvin) => 1_000_000 / kelvin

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

function fader() {
  const clock = createTestClock(1_000_000)
  const shown = []
  const { fadeTo, follow } = createFader((kelvin) => shown.push(kelvin), clock.every, clock.now)
  return { fadeTo, follow, shown, pass: clock.pass, setBack: clock.setBack }
}

test("a fade of no length is shown at once, and only then", () => {
  const { fadeTo, shown, pass } = fader()
  fadeTo(3000, 0)
  pass(1)
  assert.deepEqual(shown, [3000])
})

test("a fade begins neutral, moves with the time, and stops when it gets there", () => {
  const { fadeTo, shown, pass } = fader()
  fadeTo(3000, 5)
  assert.deepEqual(shown, [])
  pass(2.5)
  assertNear(shown[0], 1_000_000 / ((mireds(neutral) + mireds(3000)) / 2), 0.5)
  pass(2.5)
  assert.equal(shown[1], 3000)
  pass(1)
  assert.equal(shown.length, 2)
})

test("a fade that interrupts another begins where that one had got to", () => {
  const { fadeTo, shown, pass } = fader()
  fadeTo(3000, 5)
  pass(2.5)
  fadeTo(neutral, 5)
  // Long enough for the first step of the new fade, and too short for it to get far
  pass(0.04)
  assertNear(shown[1], shown[0], 20)
})

test("following a temperature leaves a fade to finish there, and otherwise shows it at once", () => {
  const { fadeTo, follow, shown, pass } = fader()
  fadeTo(3000, 5)
  follow(2900)
  assert.deepEqual(shown, [])
  pass(5)
  assert.deepEqual(shown, [2900])
  follow(2800)
  pass(1)
  assert.deepEqual(shown, [2900, 2800])
})

test("a fade whose last step fails stops all the same", () => {
  const clock = createTestClock(1_000_000)
  let steps = 0
  const { fadeTo } = createFader(
    () => {
      steps += 1
      throw new Error("oops")
    },
    clock.every,
    clock.now,
  )
  fadeTo(3000, 5)
  assert.throws(() => clock.pass(5), /oops/)
  clock.pass(1)
  assert.equal(steps, 1)
})

test("a temperature that is followed after a fade shows at once when the clock is set back, to within it or before it", () => {
  for (const seconds of [58, 3600]) {
    const { fadeTo, follow, shown, pass, setBack } = fader()
    fadeTo(3000, 5)
    pass(5)
    pass(55)
    setBack(seconds)
    follow(2900)
    assert.deepEqual(shown, [3000, 2900], `set back ${seconds} seconds`)
  }
})

test("a fade goes on from where it was when the clock is set back", () => {
  const { fadeTo, shown, pass, setBack } = fader()
  fadeTo(3000, 5)
  pass(2.5)
  setBack(3600)
  pass(0.04)
  assertNear(shown[1], shown[0], 20)
  pass(5)
  assert.equal(shown[2], 3000)
})
