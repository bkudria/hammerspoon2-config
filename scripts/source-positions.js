"use strict"

const fs = require("node:fs")
const { SourceMap } = require("node:module")
const path = require("node:path")
const { fileURLToPath } = require("node:url")

const compiledFrame = /(file:\S+\/out\/\S+\.js):(\d+):(\d+)/g

// Hammerspoon 2 puts a line of its own before those of a required file
const ADDED_LINES = 1

function readMap(file) {
  try {
    return new SourceMap(JSON.parse(fs.readFileSync(`${file}.map`, "utf8")))
  } catch {
    return null
  }
}

// The place that a position in a compiled file came from, by its path in the config's directory, or null without a map
// that has it
function sourceOf(file, line, column) {
  const origin = readMap(file)?.findOrigin(line - ADDED_LINES, column)
  if (!origin?.fileName) return null
  const config = file.slice(0, file.lastIndexOf("/out/"))
  const source = path.resolve(path.dirname(file), origin.fileName)
  return `${path.relative(config, source)}:${origin.lineNumber}:${origin.columnNumber}`
}

// Puts beside each frame of a stack trace in the text its place in the TypeScript, where the build's source maps have it
function withSourcePositions(text) {
  return text.replace(compiledFrame, (frame, url, line, column) => {
    const source = sourceOf(fileURLToPath(url), Number(line), Number(column))
    return source ? `${frame} (${source})` : frame
  })
}

module.exports = { withSourcePositions }
