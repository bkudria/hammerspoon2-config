"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { functionsOver, looser, tighter, tightened, unexplained } = require("../scripts/ratchet")

const limits = { cognitive: 15, cyclomatic: 20, lines: 60 }
const record = (changes = {}) => ({
  limits,
  score: 91,
  ignoreComments: 0,
  functions: { "src/deck.ts startDeck": { lines: 143 } },
  loosened: [],
  ...changes,
})
const measured = (path, name, sizes) => ({ path, name, cognitive: 0, cyclomatic: 1, lines: 1, ...sizes })

test("a function is recorded only for the limits it is over", () => {
  const functions = [
    measured("src/a.ts", "long", { lines: 61, cognitive: 15 }),
    measured("src/a.ts", "fine", { lines: 60, cognitive: 15, cyclomatic: 20 }),
    measured("src/b.ts", "tangled", { cognitive: 16, cyclomatic: 21 }),
  ]
  assert.deepEqual(functionsOver(limits, functions), {
    "src/a.ts long": { lines: 61 },
    "src/b.ts tangled": { cognitive: 16, cyclomatic: 21 },
  })
})

test("functions that share a name in a file are recorded apart", () => {
  const functions = [measured("src/a.ts", "<arrow>", { lines: 70 }), measured("src/a.ts", "<arrow>", { lines: 80 })]
  assert.deepEqual(functionsOver(limits, functions), {
    "src/a.ts <arrow>": { lines: 70 },
    "src/a.ts <arrow> #2": { lines: 80 },
  })
})

test("what is unchanged is neither looser nor tighter", () => {
  assert.deepEqual(looser(record(), record()), [])
  assert.deepEqual(tighter(record(), record()), [])
})

test("a lower score, a longer function and one newly over a limit are looser", () => {
  const now = record({
    score: 90.9,
    functions: { "src/deck.ts startDeck": { lines: 144 }, "src/new.ts tangled": { cognitive: 16 } },
  })
  assert.deepEqual(looser(record(), now), [
    { what: "score", from: 91, to: 90.9 },
    { what: "src/deck.ts startDeck lines", from: 143, to: 144 },
    { what: "src/new.ts tangled cognitive", from: null, to: 16 },
  ])
})

test("a raised limit and an ignore comment are looser", () => {
  const now = record({ limits: { ...limits, lines: 200 }, ignoreComments: 1 })
  assert.deepEqual(looser(record(), now), [
    { what: "limit on lines", from: 60, to: 200 },
    { what: "ignore comments", from: 0, to: 1 },
  ])
})

test("a higher score and a function no longer over its limit are tighter", () => {
  assert.deepEqual(tighter(record(), record({ score: 92, functions: {} })), [
    { what: "score", from: 91, to: 92 },
    { what: "src/deck.ts startDeck lines", from: 143, to: null },
  ])
})

test("tightening takes what improved, and never what got worse", () => {
  const before = record({ functions: { "a f": { lines: 90, cognitive: 18 }, "a g": { lines: 70 } } })
  const now = record({ score: 90, functions: { "a f": { lines: 80, cognitive: 19 }, "a new": { lines: 99 } } })
  assert.deepEqual(tightened(before, now), record({ functions: { "a f": { lines: 80, cognitive: 18 } } }))
})

test("a record loosened by hand is unexplained", () => {
  const edited = record({ functions: { "src/deck.ts startDeck": { lines: 153 } } })
  assert.deepEqual(unexplained(record(), edited), [{ what: "src/deck.ts startDeck lines", from: 143, to: 153 }])
})

test("a new entry with its reason explains a loosening, up to the value it gives", () => {
  const entry = { reason: "A new dial", changes: [{ what: "score", from: 91, to: 90 }] }
  assert.deepEqual(unexplained(record(), record({ score: 90, loosened: [entry] })), [])
  assert.deepEqual(unexplained(record(), record({ score: 89, loosened: [entry] })), [
    { what: "score", from: 91, to: 89 },
  ])
})

test("an entry that was already there explains nothing new", () => {
  const entry = { reason: "Long ago", changes: [{ what: "score", from: 92, to: 80 }] }
  const before = record({ loosened: [entry] })
  assert.deepEqual(unexplained(before, record({ score: 85, loosened: [entry] })), [{ what: "score", from: 91, to: 85 }])
})
