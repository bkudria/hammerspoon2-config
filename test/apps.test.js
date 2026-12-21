'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { apps, whenFrontmost } = require('../out/src/apps')

test("Chrome's key, pressed while Chrome is in front, does what Chrome's file lists for then", () => {
  const press = whenFrontmost(apps.chrome, apps.chrome.bundleID)
  assert.equal(typeof press, 'function')
  assert.equal(press, apps.chrome.whenFrontmost)
})

test("an app's key has no action of its own while another app is in front, or none", () => {
  assert.equal(whenFrontmost(apps.chrome, apps.slack.bundleID), null)
  assert.equal(whenFrontmost(apps.chrome, 'com.apple.finder'), null)
  assert.equal(whenFrontmost(apps.chrome, null), null)
})

test('only Chrome has an action for its key while it is in front', () => {
  const names = Object.keys(apps).filter((name) => whenFrontmost(apps[name], apps[name].bundleID))
  assert.deepEqual(names, ['chrome'])
})
