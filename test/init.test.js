"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { readFileSync } = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")

const init = readFileSync(path.join(__dirname, "..", "init.js"), "utf8")

// Runs init.js with what each file that it requires gives, and gives its globals and what escaped it
function load(files) {
  const context = {
    hs: { ipc: { start: () => {} }, openConsole: () => {} },
    require: (file) => {
      if (!files[file]) throw new Error(`Cannot find ${file}`)
      return files[file]
    },
  }
  try {
    vm.runInNewContext(init, context)
    return { report: context.startupReport }
  } catch (error) {
    return { report: context.startupReport, error }
  }
}

test("a config that throws as it starts is reported as failed, and the error still reaches Hammerspoon 2", () => {
  const failure = new Error("Deliberate failure")
  const start = () => {
    throw failure
  }
  const { report, error } = load({ "./out/config.js": { start }, "./out/src/overlay.js": { showBroken: () => {} } })
  assert.equal(report?.status, "failed")
  assert.equal(error, failure)
})

test("a config that was never built is reported as failed", () => {
  const { report, error } = load({})
  assert.equal(report?.status, "failed")
  assert.match(error.message, /out\/config\.js/)
})

test("the report of a config that started is left to the config", () => {
  assert.deepEqual(load({ "./out/config.js": { start: () => {} } }), { report: undefined })
})
