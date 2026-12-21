'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { apps, secondPress } = require('../out/src/apps')

test("Chrome's key, pressed while Chrome is in front, is the press that Chrome's file lists", () => {
  const press = secondPress(apps.chrome, apps.chrome.bundleID)
  assert.equal(typeof press, 'function')
  assert.equal(press, apps.chrome.secondPress)
})

test("an app's key is no second press while another app is in front, or none", () => {
  assert.equal(secondPress(apps.chrome, apps.slack.bundleID), null)
  assert.equal(secondPress(apps.chrome, 'com.apple.finder'), null)
  assert.equal(secondPress(apps.chrome, null), null)
})

test('only Chrome has a second press', () => {
  const others = Object.values(apps).filter((app) => app !== apps.chrome)
  assert.equal(others.length, 5)
  for (const app of others) assert.equal(secondPress(app, app.bundleID), null, app.bundleID)
})
