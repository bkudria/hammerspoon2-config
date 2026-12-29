"use strict"

const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const { parseArgs } = require("node:util")
const { functionsOver, looser, tighter, tightened, unexplained } = require("./ratchet")

const RECORD = "quality.json"

const HELP = `Usage: npm run quality [-- <option>]

Fails when the code is worse than quality.json records, so that its quality can
only go up. It runs before each commit, and in CI.

"npm run quality" builds first: fallow finds what the tests use through out/.

What it holds:
  Unused code      There is none: no unused file, export, type or dependency.
  The score        fallow's health score, from 0 to 100, can't fall. Unused
                   exports, long functions, coupling, duplication, import cycles
                   and complexity lower it.
  The functions    None is over a limit in quality.json: on cognitive
                   complexity, cyclomatic complexity and lines. One that was
                   over when it was recorded can't grow, and is dropped from the
                   record once it is within the limits.
  Ignore comments  There can't be more of the comments that silence fallow.

Tests are not scored or held to the limits. What they use counts as used.

A function is known by its file and name, so one that is over a limit counts as
new when it is moved or renamed.

When it fails:
  Worse code       Improve it. The errors say what got worse, and from what.
  Better code      Record the gain with --tighten, and commit quality.json.
  A record looser than the last commit's, with no reason given for it
                   Undo the edit to quality.json.

Options:
  --tighten           Record what got better. What got worse is left as it was,
                      and still fails.
  --loosen <reason>   Accept the code as it is, and record the reason and what
                      got worse. This is the owner's to allow, each time.
  --base <commit>     Compare quality.json with the one in this commit, instead
                      of the last one. CI gives the commit before the push.
  -h, --help          Show this help, and check nothing.

Exit status:
  0  The code is as good as the record.
  1  It is worse, or better than the record says.
  2  An argument wasn't understood, or the code couldn't be measured.

Needs:
  fallow on the PATH, where npm run puts it, at the version in package.json.
  Another version can score the same code differently.
`

class CannotCheck extends Error {}

function run(command, args) {
  const { status, stdout, stderr, error } = spawnSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  if (error) throw new CannotCheck(`Could not run ${command}: ${error.message}`)
  return { status, stdout, stderr }
}

function parseRecord(text, where) {
  let record
  try {
    record = JSON.parse(text)
  } catch (error) {
    throw new CannotCheck(`${where} is not JSON: ${error.message}`)
  }
  if (!record?.limits || !record.functions || !Array.isArray(record.loosened) || !Number.isFinite(record.score)) {
    throw new CannotCheck(`${where} is not a record of quality.`)
  }
  return record
}

function readRecord() {
  if (!fs.existsSync(RECORD)) throw new CannotCheck(`There is no ${RECORD} here.`)
  return parseRecord(fs.readFileSync(RECORD, "utf8"), RECORD)
}

function recordIn(commit) {
  if (run("git", ["rev-parse", "--verify", "--quiet", `${commit}^{commit}`]).status !== 0) {
    throw new CannotCheck(`There is no commit "${commit}".`)
  }
  const file = `${commit}:./${RECORD}`
  if (run("git", ["cat-file", "-e", file]).status !== 0) return undefined
  return parseRecord(run("git", ["show", file]).stdout, file)
}

function unusedCode() {
  const { status, stdout, stderr } = run("fallow", ["dead-code", "--quiet"])
  if (status > 1) throw new CannotCheck(`fallow could not look for unused code.\n${stderr || stdout}`)
  return status === 0 ? "" : stdout.trim()
}

function countIgnoreComments() {
  const comment = "(//|/[*])[[:space:]]*fallow-(ignore|override)"
  const { status, stdout, stderr } = run("git", [
    "grep",
    "--untracked",
    "-hE",
    comment,
    "--",
    "*.ts",
    "*.js",
    ":!test/",
  ])
  if (status > 1) throw new CannotCheck(`git could not look for ignore comments.\n${stderr}`)
  return stdout.split("\n").filter(Boolean).length
}

function measure(limits) {
  // A limit of 0 makes fallow list every function, with its measurements
  const everything = ["--max-cyclomatic", "0", "--max-cognitive", "0"]
  const { stdout, stderr } = run("fallow", [
    "health",
    "--score",
    "--complexity",
    "--quiet",
    "--format",
    "json",
    ...everything,
  ])
  let report
  try {
    report = JSON.parse(stdout)
  } catch {
    throw new CannotCheck(`fallow gave no measurements.\n${stderr || stdout}`)
  }
  const score = report.health_score?.score
  if (!Number.isFinite(score) || !Array.isArray(report.findings) || report.findings.length === 0) {
    throw new CannotCheck("fallow's report has no score or no functions.")
  }
  // fallow lists a function once for each of its rules that the function breaks
  const each = new Map(
    report.findings.map(({ details }) => [`${details.path}:${details.line}:${details.col}`, details]),
  )
  const functions = [...each.values()].map((details) => ({
    path: details.path,
    name: details.name,
    cognitive: details.cognitive,
    cyclomatic: details.cyclomatic,
    lines: details.line_count,
  }))
  return { limits, score, ignoreComments: countIgnoreComments(), functions: functionsOver(limits, functions) }
}

function write(record) {
  fs.writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`)
}

function listed(changes) {
  return changes
    .map(({ what, from, to }) => `  ${what}: ${from ?? "within the limit"} → ${to ?? "within the limit"}`)
    .join("\n")
}

function loosen(reason, before, record, now) {
  const earlier = before ?? record
  const changes = looser(earlier, now)
  write({ ...now, loosened: changes.length > 0 ? [...earlier.loosened, { reason, changes }] : earlier.loosened })
  console.log(changes.length > 0 ? `Loosened, because: ${reason}\n${listed(changes)}` : "Nothing got worse.")
}

function problems(before, record, now) {
  const found = []
  const unused = unusedCode()
  const worse = looser(record, now)
  const better = tighter(record, now)
  const unaccounted = before ? unexplained(before, record) : []

  if (unused) found.push(`There is unused code.\n${unused}`)
  if (worse.length > 0) found.push(`The code got worse. Improve it.\n${listed(worse)}`)
  if (better.length > 0) {
    found.push(`The code got better. Record it with: npm run quality -- --tighten\n${listed(better)}`)
  }
  if (unaccounted.length > 0) {
    found.push(`${RECORD} was loosened with no reason given. Undo that.\n${listed(unaccounted)}`)
  }
  return found
}

function check(options) {
  const before = recordIn(options.base)
  let record = readRecord()
  const now = measure(record.limits)

  if (options.loosen !== undefined) return loosen(options.loosen, before, record, now)
  if (options.tighten) {
    record = tightened(record, now)
    write(record)
  }

  const found = problems(before, record, now)
  if (found.length > 0) {
    console.error(found.join("\n\n"))
    process.exitCode = 1
  } else {
    console.log(`The code is as good as recorded: score ${now.score}.`)
  }
}

function options() {
  try {
    const { values } = parseArgs({
      options: {
        base: { type: "string", default: "HEAD" },
        help: { type: "boolean", short: "h", default: false },
        loosen: { type: "string" },
        tighten: { type: "boolean", default: false },
      },
    })
    if (values.loosen !== undefined && !values.loosen.trim()) throw new Error("--loosen needs a reason")
    if (values.loosen !== undefined && values.tighten) throw new Error("--loosen and --tighten don't go together")
    return values
  } catch (error) {
    throw new CannotCheck(`${error.message}\nRun it with --help to see how it is used.`)
  }
}

try {
  const given = options()
  if (given.help) process.stdout.write(HELP)
  else check(given)
} catch (error) {
  if (!(error instanceof CannotCheck)) throw error
  console.error(`quality: ${error.message}`)
  process.exitCode = 2
}
