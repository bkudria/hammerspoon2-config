'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { apps, whenFrontmost } = require('../out/src/apps')

test("Chrome's key, pressed while Chrome is in front, is the press that Chrome's file lists", () => {
  const press = whenFrontmost(apps.chrome, apps.chrome.bundleID)
  assert.equal(typeof press, 'function')
  assert.equal(press, apps.chrome.whenFrontmost)
})

test("an app's key is no second press while another app is in front, or none", () => {
  assert.equal(whenFrontmost(apps.chrome, apps.slack.bundleID), null)
  assert.equal(whenFrontmost(apps.chrome, 'com.apple.finder'), null)
  assert.equal(whenFrontmost(apps.chrome, null), null)
})

test('only Chrome has a second press', () => {
  const others = Object.values(apps).filter((app) => app !== apps.chrome)
  assert.equal(others.length, 5)
  for (const app of others) assert.equal(whenFrontmost(app, app.bundleID), null, app.bundleID)
})
