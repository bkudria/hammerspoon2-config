"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { registerHooks } = require("node:module")

// Has a library fail to load for the rest of the test, with every file loaded anew
function breakLibrary(t, name) {
  for (const file of Object.keys(require.cache)) delete require.cache[file]
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier.includes(name)) throw new Error(`Deliberate failure of ${name}`)
      return next(specifier, context)
    },
  })
  t.after(() => hooks.deregister())
}

for (const name of ["node:sqlite", "tweetnacl"]) {
  test(`without ${name}, the config still loads and only the clipboard history fails to start`, async (t) => {
    breakLibrary(t, name)
    assert.equal(typeof require("../out/config").start, "function")
    const { startClipboardHistory } = require("../out/src/clipboard/clipboard")
    await assert.rejects(startClipboardHistory({ unlockedMinutes: 5 }), new RegExp(`Deliberate failure of ${name}`))
  })
}
