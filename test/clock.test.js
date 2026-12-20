'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { timeText, dateText } = require('../out/src/clock')

const at = (hours, minutes) => new Date(2026, 0, 15, hours, minutes)
const on = (year, month, day) => new Date(year, month - 1, day, 12)

test('the time is the hours of a 24-hour clock and the minutes, two digits each', () => {
  assert.equal(timeText(at(14, 0)), '14:00')
  assert.equal(timeText(at(9, 5)), '09:05')
  assert.equal(timeText(at(0, 0)), '00:00')
})

test('the date is the weekday over the month and a two-digit day', () => {
  assert.equal(dateText(on(2026, 12, 20)), 'Sunday\nDecember 20')
  assert.equal(dateText(on(2026, 1, 5)), 'Monday\nJanuary 05')
})
