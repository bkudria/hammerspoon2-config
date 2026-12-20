'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { timeText } = require('../out/src/clock')

const at = (hours, minutes) => new Date(2026, 0, 15, hours, minutes)

test('the time is the hours of a 24-hour clock and the minutes, two digits each', () => {
  assert.equal(timeText(at(14, 0)), '14:00')
  assert.equal(timeText(at(9, 5)), '09:05')
  assert.equal(timeText(at(0, 0)), '00:00')
})
