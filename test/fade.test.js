"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { fadeTemperature, isFadeOver, createFader } = require("../out/src/colortemp/fade")
const { neutral } = require("../out/src/colortemp/temperature")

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
