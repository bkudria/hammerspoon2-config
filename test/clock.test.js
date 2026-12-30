"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const {
  timeText,
  dateText,
  twelveHourTime,
  fullDateText,
  nextFullHour,
  hourToShow,
  secondsUntilNextMinute,
} = require("../out/src/clock")
const { inTimeZone } = require("./support/time-zone")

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

test("the 12-hour time has no leading zero in its hours, and its half of the day apart", () => {
  assert.deepEqual(twelveHourTime(at(8, 14)), { digits: "8:14", half: "am" })
  assert.deepEqual(twelveHourTime(at(20, 5)), { digits: "8:05", half: "pm" })
})

test("the 12-hour time counts midnight and noon as 12", () => {
  assert.deepEqual(twelveHourTime(at(0, 0)), { digits: "12:00", half: "am" })
  assert.deepEqual(twelveHourTime(at(11, 59)), { digits: "11:59", half: "am" })
  assert.deepEqual(twelveHourTime(at(12, 0)), { digits: "12:00", half: "pm" })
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

test("every weekday and month goes by its English name", () => {
  const nameOf = (day, part) => new Intl.DateTimeFormat("en-US", { [part]: "long" }).format(day)
  const everyMonth = Array.from({ length: 12 }, (_, index) => on(2026, index + 1, 5))
  const everyWeekday = Array.from({ length: 7 }, (_, index) => on(2026, 1, index + 1))
  for (const day of [...everyMonth, ...everyWeekday]) {
    assert.equal(fullDateText(day), `${nameOf(day, "weekday")}, ${day.getDate()} ${nameOf(day, "month")} 2026`)
  }
})

test("the whole date follows a change of time zone, over the end of a month and a year", (t) => {
  const moment = new Date("2026-12-31T23:00:00Z")
  inTimeZone(t, "Pacific/Auckland")
  assert.equal(fullDateText(moment), "Friday, 1 January 2027")
  assert.equal(dateText(moment), "Friday\nJanuary 01")
  assert.equal(timeText(moment), "12:00")
  inTimeZone(t, "America/Los_Angeles")
  assert.equal(fullDateText(moment), "Thursday, 31 December 2026")
  assert.equal(dateText(moment), "Thursday\nDecember 31")
  assert.equal(timeText(moment), "15:00")
})

// Daylight saving ends there at 06:00 UTC on 7 November 2027, so that the hour from 1:00 comes twice
const inNewYork = (t) => inTimeZone(t, "America/New_York")

test("the wait for the next minute is no longer than usual while daylight saving ends", (t) => {
  inNewYork(t)
  const lastMinuteBefore = new Date("2027-11-07T05:59:30Z")
  const inRepeatedHour = new Date("2027-11-07T06:30:20Z")
  assert.deepEqual([lastMinuteBefore, inRepeatedHour].map(timeText), ["01:59", "01:30"])
  assert.equal(secondsUntilNextMinute(lastMinuteBefore), 31)
  assert.equal(secondsUntilNextMinute(inRepeatedHour), 41)
})

test("both of the hours that repeat when daylight saving ends are next in their turn", (t) => {
  inNewYork(t)
  const next = ["05:30", "06:00", "06:30"].map((time) => nextFullHour(new Date(`2027-11-07T${time}:00Z`)))
  assert.deepEqual(next, [
    new Date("2027-11-07T06:00:00Z"),
    new Date("2027-11-07T07:00:00Z"),
    new Date("2027-11-07T07:00:00Z"),
  ])
})

test("both of the hours that repeat when daylight saving ends are shown, once each", (t) => {
  inNewYork(t)
  const first = new Date("2027-11-07T05:00:00Z")
  const second = new Date("2027-11-07T06:00:00Z")
  assert.deepEqual([first, second].map(timeText), ["01:00", "01:00"])
  assert.deepEqual(hourToShow(first, null), first)
  assert.deepEqual(hourToShow(second, first), second)
  assert.deepEqual(hourToShow(new Date("2027-11-07T05:59:59Z"), first), second)
  assert.equal(hourToShow(new Date("2027-11-07T06:00:20Z"), second), null)
})

test("the hour that daylight saving skips when it starts is not shown", (t) => {
  inNewYork(t)
  const three = new Date("2027-03-14T07:00:00Z")
  assert.equal(timeText(three), "03:00")
  assert.deepEqual(nextFullHour(new Date("2027-03-14T06:30:00Z")), three)
  assert.deepEqual(hourToShow(new Date("2027-03-14T06:59:59Z"), null), three)
})
