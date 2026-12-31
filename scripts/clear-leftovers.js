"use strict"

const fs = require("node:fs")
const path = require("node:path")

const HELP = `Usage: node scripts/clear-leftovers.js [--help]

Removes from out/ the compiled files, and their source maps, whose TypeScript
is gone. "npm run build" runs it after tsc has passed, as tsc leaves the old
file behind when its source is moved or removed, and a test that still loads it
would pass here and fail in a clean build.

Output:
  A line on standard output for each file that it removed.

Options:
  -h, --help  Show this help, and remove nothing.
`

const compiled = /\.js(\.map)?$/

// Gives the files that it removed, by their paths in the config's directory
function clearLeftovers(directory) {
  const leftovers = fs
    .readdirSync(path.join(directory, "out"), { recursive: true })
    .filter((file) => compiled.test(file) && !fs.existsSync(path.join(directory, file.replace(compiled, ".ts"))))
    .map((file) => path.join("out", file))
    .toSorted()
  for (const file of leftovers) fs.rmSync(path.join(directory, file))
  return leftovers
}

function main(args) {
  const [argument] = args
  if (argument === "--help" || argument === "-h") {
    process.stdout.write(HELP)
  } else if (argument !== undefined) {
    console.error(`clear-leftovers: unknown argument "${argument}"\nRun it with --help to see how it is used.`)
    process.exitCode = 2
  } else {
    for (const file of clearLeftovers(path.join(__dirname, ".."))) console.log(`Removed ${file}, whose source is gone`)
  }
}

if (require.main === module) main(process.argv.slice(2))

module.exports = { clearLeftovers }
