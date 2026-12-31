"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { pathToFileURL } = require("node:url")
const { withSourcePositions } = require("../scripts/source-positions")

const root = path.join(__dirname, "..")

function temporaryDirectory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "source positions "))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

// Where a file has this text, counted from 1
function find(file, text) {
  const lines = fs.readFileSync(file, "utf8").split("\n")
  const index = lines.findIndex((line) => line.includes(text))
  return { line: index + 1, column: lines[index].indexOf(text) + 1 }
}

// A frame as Hammerspoon 2 gives it for a required file, whose lines it counts one too high
function frameAt(directory, file, text) {
  const { line, column } = find(path.join(root, file), text)
  return `f@${pathToFileURL(path.join(directory, file))}:${line + 1}:${column}`
}

const neighbor = "neighbor && {"
const source = find(path.join(root, "src/window.ts"), neighbor)
const position = `src/window.ts:${source.line}:${source.column}`

test("a frame in a compiled file gets its place in the TypeScript beside it", () => {
  const frame = frameAt(root, "out/src/window.js", neighbor)
  assert.equal(withSourcePositions(frame), `${frame} (${position})`)
})

test("every frame of a trace gets its own, and the rest of the text stays", () => {
  const frame = frameAt(root, "out/src/window.js", neighbor)
  assert.equal(
    withSourcePositions(`Stack trace: ${frame}\n@\n${frame}\neval@[native code]`),
    `Stack trace: ${frame} (${position})\n@\n${frame} (${position})\neval@[native code]`,
  )
})

test("a config reached through a link, in a folder with a space in its name, is read too", (t) => {
  const link = path.join(temporaryDirectory(t), "config")
  fs.symlinkSync(root, link)
  const frame = frameAt(link, "out/src/window.js", neighbor)
  assert.equal(withSourcePositions(frame), `${frame} (${position})`)
})

test("a frame stays as it is without a map that can be used", (t) => {
  const dir = path.join(temporaryDirectory(t), "out")
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, "broken.js.map"), "{")
  fs.writeFileSync(path.join(dir, "empty.js.map"), JSON.stringify({ version: 3, sources: [], names: [], mappings: "" }))
  for (const name of ["missing", "broken", "empty"]) {
    const frame = `f@${pathToFileURL(path.join(dir, `${name}.js`))}:4:16`
    assert.equal(withSourcePositions(frame), frame)
  }
  const init = `@${pathToFileURL(path.join(root, "init.js"))}:5:10`
  assert.equal(withSourcePositions(init), init)
})
