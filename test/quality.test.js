"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const standInFallow = `#!/bin/sh
case "$1" in
  dead-code) cat unused.txt; [ ! -s unused.txt ] ;;
  health) cat health.json ;;
esac
`

// Under a git hook these name the repo being committed to, and would override the test's own
const environment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")))

const recorded = {
  limits: { cognitive: 15, cyclomatic: 20, lines: 60 },
  score: 91,
  ignoreComments: 0,
  functions: { "src/a.ts long": { lines: 100 } },
  loosened: [],
}

function project(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "quality-test-")))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const write = (name, content) => fs.writeFileSync(path.join(dir, name), content)
  const run = (command, ...args) =>
    spawnSync(command, args, {
      cwd: dir,
      encoding: "utf8",
      env: { ...environment, PATH: `${dir}${path.delimiter}${process.env.PATH}` },
    })
  const git = (...args) => {
    const { status, stderr } = run("git", "-c", "user.name=Test", "-c", "user.email=test@example.com", ...args)
    assert.equal(status, 0, stderr)
  }

  const there = {
    record: (record) => write("quality.json", JSON.stringify(record)),
    readRecord: () => JSON.parse(fs.readFileSync(path.join(dir, "quality.json"), "utf8")),
    unused: (text) => write("unused.txt", text),
    source: (text) => write("a.ts", text),
    measures({ score = 91, lines = 100 }) {
      const details = {
        path: "src/a.ts",
        name: "long",
        line: 1,
        col: 0,
        cognitive: 1,
        cyclomatic: 1,
        line_count: lines,
      }
      // fallow lists a function once for each of its rules that the function breaks
      const findings = [
        { rule: "high-cyclomatic-complexity", details },
        { rule: "high-cognitive-complexity", details },
      ]
      write("health.json", JSON.stringify({ health_score: { score }, findings }))
    },
    commit() {
      git("add", "--all")
      git("-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "commit", "--quiet", "--message=x")
    },
    quality: (...args) => run(process.execPath, path.join(__dirname, "..", "scripts", "quality.js"), ...args),
  }
  fs.writeFileSync(path.join(dir, "fallow"), standInFallow, { mode: 0o755 })
  there.unused("")
  there.source("const a = 1\n")
  there.measures({})
  there.record(recorded)
  git("init", "--quiet")
  there.commit()
  return there
}

test("unchanged code passes", (t) => {
  const { status, stdout, stderr } = project(t).quality()
  assert.equal(status, 0, stderr)
  assert.match(stdout, /score 91/)
})

test("worse code fails, naming what got worse, and tightening doesn't accept it", (t) => {
  const there = project(t)
  there.measures({ score: 90, lines: 101 })
  const { status, stderr } = there.quality()
  assert.equal(status, 1)
  assert.match(stderr, /score: 91 → 90/)
  assert.match(stderr, /src\/a\.ts long lines: 100 → 101/)

  assert.equal(there.quality("--tighten").status, 1)
  assert.deepEqual(there.readRecord(), recorded)
})

test("better code fails until the record is tightened", (t) => {
  const there = project(t)
  there.measures({ score: 92, lines: 50 })
  const { status, stderr } = there.quality()
  assert.equal(status, 1)
  assert.match(stderr, /--tighten/)

  assert.equal(there.quality("--tighten").status, 0)
  assert.deepEqual(there.readRecord(), { ...recorded, score: 92, functions: {} })
  assert.equal(there.quality().status, 0)
})

test("unused code fails, and is shown", (t) => {
  const there = project(t)
  there.unused("src/a.ts:1 forgotten")
  const { status, stderr } = there.quality()
  assert.equal(status, 1)
  assert.match(stderr, /forgotten/)
})

test("an ignore comment is worse", (t) => {
  const there = project(t)
  there.source("// fallow-ignore-next-line unused-export\nexport const a = 1\n")
  const { status, stderr } = there.quality()
  assert.equal(status, 1)
  assert.match(stderr, /ignore comments: 0 → 1/)
})

test("a record loosened by hand fails, against the last commit or an earlier one", (t) => {
  const there = project(t)
  there.measures({ lines: 110 })
  there.record({ ...recorded, functions: { "src/a.ts long": { lines: 110 } } })
  assert.equal(there.quality().status, 1)

  there.commit()
  assert.equal(there.quality().status, 0)
  const { status, stderr } = there.quality("--base", "HEAD~1")
  assert.equal(status, 1)
  assert.match(stderr, /src\/a\.ts long lines: 100 → 110/)
})

test("loosening records the reason, and then passes", (t) => {
  const there = project(t)
  there.measures({ lines: 110 })
  assert.equal(there.quality("--loosen", "A new dial").status, 0)
  assert.deepEqual(there.readRecord().loosened, [
    { reason: "A new dial", changes: [{ what: "src/a.ts long lines", from: 100, to: 110 }] },
  ])
  assert.equal(there.quality().status, 0)

  there.measures({ lines: 111 })
  assert.equal(there.quality().status, 1)
})

test("a second loosening before a commit replaces the first", (t) => {
  const there = project(t)
  there.measures({ lines: 110 })
  there.quality("--loosen", "First")
  there.measures({ lines: 120 })
  there.quality("--loosen", "Second")
  assert.deepEqual(there.readRecord().loosened, [
    { reason: "Second", changes: [{ what: "src/a.ts long lines", from: 100, to: 120 }] },
  ])
})

test("what can't be measured or understood is status 2", (t) => {
  const there = project(t)
  assert.equal(there.quality("--loosen").status, 2)
  assert.equal(there.quality("--loosen", " ").status, 2)
  assert.equal(there.quality("--unknown").status, 2)
  assert.equal(there.quality("--base", "no-such-commit").status, 2)
  there.record("not a record")
  assert.equal(there.quality().status, 2)
})

test("help says how to use it, and checks nothing", (t) => {
  const there = project(t)
  there.unused("src/a.ts:1 forgotten")
  const { status, stdout } = there.quality("--help")
  assert.equal(status, 0)
  assert.match(stdout, /Usage:/)
})
