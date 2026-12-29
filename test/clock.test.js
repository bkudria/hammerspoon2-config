"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  timeText,
  dateText,
  shortTimeText,
  fullDateText,
  nextFullHour,
  hourToShow,
  secondsUntilNextMinute,
} = require("../out/src/clock")

const at = (hours, minutes, seconds = 0, milliseconds = 0) =>
  new Date(2026, 0, 15, hours, minutes, seconds, milliseconds)
const on = (year, month, day) => new Date(year, month - 1, day, 12)

test("the time is the hours of a 24-hour clock and the minutes, two digits each", () => {
  assert.equal(timeText(at(14, 0)), "14:00")
  assert.equal(timeText(at(9, 5)), "09:05")
  assert.equal(timeText(at(0, 0)), "00:00")
})

test("the date is the weekday over the month and a two-digit day", () => {
  assert.equal(dateText(on(2026, 12, 20)), "Sunday\nDecember 20")
  assert.equal(dateText(on(2026, 1, 5)), "Monday\nJanuary 05")
})

test("the short time has no leading zero in its hours, and still counts them to 24", () => {
  assert.equal(shortTimeText(at(8, 14)), "8:14")
  assert.equal(shortTimeText(at(9, 5)), "9:05")
  assert.equal(shortTimeText(at(0, 0)), "0:00")
  assert.equal(shortTimeText(at(20, 14)), "20:14")
})

test("the full date is the weekday, the day, the month and the year", () => {
  assert.equal(fullDateText(on(2026, 12, 29)), "Tuesday, 29 December 2026")
  assert.equal(fullDateText(on(2026, 1, 5)), "Monday, 5 January 2026")
})

test("the next full hour is the first one after the moment", () => {
  assert.deepEqual(nextFullHour(at(14, 37, 10)), at(15, 0))
  assert.deepEqual(nextFullHour(at(14, 59, 59, 999)), at(15, 0))
  assert.deepEqual(nextFullHour(at(14, 0)), at(15, 0))
  assert.deepEqual(nextFullHour(at(23, 30)), new Date(2026, 0, 16, 0, 0))
})

test("a timer that fires within a minute of a full hour shows that hour", () => {
  assert.deepEqual(hourToShow(at(14, 0), null), at(14, 0))
  assert.deepEqual(hourToShow(at(13, 59, 59), null), at(14, 0))
  assert.deepEqual(hourToShow(at(14, 0, 45), null), at(14, 0))
  assert.deepEqual(hourToShow(at(23, 59, 30), null), new Date(2026, 0, 16, 0, 0))
})

test("a timer that fires further from a full hour shows nothing", () => {
  assert.equal(hourToShow(at(14, 37), null), null)
  assert.equal(hourToShow(at(14, 1, 1), null), null)
  assert.equal(hourToShow(at(13, 58, 59), null), null)
})

test("no hour is shown twice", () => {
  assert.equal(hourToShow(at(14, 0, 20), at(14, 0)), null)
  assert.deepEqual(hourToShow(at(15, 0), at(14, 0)), at(15, 0))
})

test("the wait for the next minute ends a second into it, so that a timer that is early still finds it", () => {
  assert.equal(secondsUntilNextMinute(at(9, 5, 30)), 31)
  assert.equal(secondsUntilNextMinute(at(9, 5, 0)), 61)
  assert.equal(secondsUntilNextMinute(at(9, 5, 59, 500)), 1.5)
  assert.equal(secondsUntilNextMinute(at(23, 59, 59)), 2)
})

test("the wait for the next minute is no longer than usual while daylight saving ends", (t) => {
  const { TZ } = process.env
  t.after(() => {
    if (TZ === undefined) delete process.env.TZ
    else process.env.TZ = TZ
  })
  process.env.TZ = "America/New_York"

  const lastMinuteBefore = new Date("2027-11-07T05:59:30Z")
  const inRepeatedHour = new Date("2027-11-07T06:30:20Z")
  assert.deepEqual([lastMinuteBefore, inRepeatedHour].map(timeText), ["01:59", "01:30"])
  assert.equal(secondsUntilNextMinute(lastMinuteBefore), 31)
  assert.equal(secondsUntilNextMinute(inRepeatedHour), 41)
})
