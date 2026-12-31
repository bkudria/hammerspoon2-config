"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { clearLeftovers } = require("../scripts/clear-leftovers")

// A directory that holds these files
function directoryWith(t, files) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "clear leftovers "))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true })
    fs.writeFileSync(path.join(directory, file), "")
  }
  return directory
}

// What it says as it clears the directory
function clear(directory) {
  const said = []
  clearLeftovers(directory, (message) => said.push(message))
  return said
}

const filesIn = (directory) =>
  fs
    .readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)))
    .toSorted()

test("a compiled file goes with its map once its TypeScript has moved, and the others stay", (t) => {
  const kept = ["config.ts", "out/config.js", "out/config.js.map", "out/src/queue.js", "out/src/queue.js.map"]
  const directory = directoryWith(t, [...kept, "src/queue.ts", "out/src/deck/queue.js", "out/src/deck/queue.js.map"])

  assert.deepEqual(clear(directory), [
    "Removed out/src/deck/queue.js, whose source is gone",
    "Removed out/src/deck/queue.js.map, whose source is gone",
  ])
  assert.deepEqual(filesIn(directory), [...kept, "src/queue.ts"].toSorted())
})

test("a map goes even when its compiled file has gone already", (t) => {
  const directory = directoryWith(t, ["out/src/old.js.map"])
  assert.deepEqual(clear(directory), ["Removed out/src/old.js.map, whose source is gone"])
})

test("a file that the build doesn't write stays", (t) => {
  const directory = directoryWith(t, ["out/notes.txt"])
  assert.deepEqual(clear(directory), [])
  assert.deepEqual(filesIn(directory), ["out/notes.txt"])
})

const run = (...args) =>
  spawnSync(process.execPath, [path.join(__dirname, "../scripts/clear-leftovers.js"), ...args], { encoding: "utf8" })

test("the help is shown when it is asked for", () => {
  for (const option of ["--help", "-h"]) {
    const { status, stdout } = run(option)
    assert.equal(status, 0)
    assert.match(stdout, /^Usage: /)
  }
})

test("an argument that it doesn't know is refused", () => {
  const { status, stdout, stderr } = run("--force")
  assert.equal(status, 2)
  assert.equal(stdout, "")
  assert.match(stderr, /unknown argument "--force"/)
})

test("the build that these tests load has no leftovers", () => {
  const { status, stdout } = run()
  assert.equal(status, 0)
  assert.equal(stdout, "")
})
