"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { sunElevation } = require("../out/src/colortemp/sun")

const greenwich = { latitude: 51.4769, longitude: 0 }
const sydney = { latitude: -33.86, longitude: 151.21 }
const reykjavik = { latitude: 64.15, longitude: -21.94 }

// Almanacs give sunrise and sunset to the minute, at the moment the sun's center is 0.833° below the horizon
const horizon = -0.833

const assertNear = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

const minutes = (from, to) => Math.abs(from.getTime() - to.getTime()) / 60_000

// The moment within an hour either side of the almanac's where the sun crosses the horizon
function crossing(place, almanac) {
  const start = new Date(almanac).getTime() - 3_600_000
  const above = (time) => sunElevation(new Date(time), place) > horizon
  const rising = !above(start)
  for (let time = start; time < start + 7_200_000; time += 1000) {
    if (above(time) === rising) return new Date(time)
  }
  throw new Error(`the sun never crosses the horizon near ${almanac}`)
}

test("the sun crosses the horizon within a minute of the almanac sunrise and sunset", () => {
  for (const { place, almanac } of [
    { place: greenwich, almanac: "2026-06-21T03:43:00Z" },
    { place: greenwich, almanac: "2026-06-21T20:21:00Z" },
    { place: greenwich, almanac: "2026-12-21T08:03:00Z" },
    { place: greenwich, almanac: "2026-12-21T15:53:00Z" },
    { place: sydney, almanac: "2026-03-19T19:57:00Z" },
    { place: sydney, almanac: "2026-03-20T08:06:00Z" },
    { place: reykjavik, almanac: "2026-09-01T06:10:00Z" },
    { place: reykjavik, almanac: "2026-09-01T20:43:00Z" },
  ]) {
    assert.ok(minutes(crossing(place, almanac), new Date(almanac)) <= 1, `${almanac} at ${JSON.stringify(place)}`)
  }
})

test("at noon on the solstices the sun stands as high as the tilt of the earth allows", () => {
  const tilt = 23.44
  assertNear(sunElevation(new Date("2026-06-21T12:02:00Z"), greenwich), 90 - greenwich.latitude + tilt, 0.1)
  assertNear(sunElevation(new Date("2026-12-21T11:58:00Z"), greenwich), 90 - greenwich.latitude - tilt, 0.1)
})

test("at midnight in winter the sun is far below the horizon", () => {
  assert.ok(sunElevation(new Date("2026-12-21T00:00:00Z"), greenwich) < -55)
})
