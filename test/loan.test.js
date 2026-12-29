"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createLoan } = require("../out/src/snippets/loan")

// A clipboard that holds "original", and a clock that moves only when the test says so.
// The next write can be refused, before the clipboard is touched or after it was cleared.
function setUp() {
  const world = { held: "original", changeCount: 7, time: 0, timers: [], refuse: null }
  const change = (held) => {
    world.held = held
    world.changeCount += 1
  }
  const loan = createLoan({
    seconds: 0.5,
    after: (seconds, action) => {
      const timer = { at: world.time + seconds, action, stopped: false }
      world.timers.push(timer)
      return { stop: () => (timer.stopped = true) }
    },
    changeCount: () => world.changeCount,
    read: () => world.held,
    write: (text) => {
      const { refuse } = world
      world.refuse = null
      if (refuse !== "untouched") change(refuse === "cleared" ? null : text)
      return refuse === null
    },
    putBack: change,
  })
  const pass = (seconds) => {
    world.time += seconds
    for (const timer of world.timers.filter(({ at, stopped }) => !stopped && at <= world.time)) {
      timer.stopped = true
      timer.action()
    }
  }
  return { world, loan, pass, copy: change }
}

test("the clipboard holds the text until the delay is over, and then what it held before", () => {
  const { world, loan, pass } = setUp()
  loan.lend("first")
  pass(0.25)
  assert.equal(world.held, "first")
  pass(0.25)
  assert.equal(world.held, "original")
})

test("a second text before the clipboard is back gets the whole delay, and the original comes back once", () => {
  const { world, loan, pass } = setUp()
  loan.lend("first")
  pass(0.25)
  loan.lend("second")
  pass(0.25)
  assert.equal(world.held, "second")
  pass(0.25)
  assert.equal(world.held, "original")
  const { changeCount } = world
  pass(1)
  assert.equal(world.changeCount, changeCount)
})

for (const refuse of ["untouched", "cleared"]) {
  test(`the original comes back when a second text is refused with the clipboard ${refuse}`, () => {
    const { world, loan, pass } = setUp()
    loan.lend("first")
    pass(0.25)
    world.refuse = refuse
    assert.throws(() => loan.lend("second"), /could not be put on the clipboard/)
    pass(0.5)
    assert.equal(world.held, "original")
  })

  test(`the original comes back when the only text is refused with the clipboard ${refuse}`, () => {
    const { world, loan, pass } = setUp()
    world.refuse = refuse
    assert.throws(() => loan.lend("first"), /could not be put on the clipboard/)
    pass(0.5)
    assert.equal(world.held, "original")
  })
}

test("what another app copies during the delay stays", () => {
  const { world, loan, pass, copy } = setUp()
  loan.lend("first")
  copy("copied")
  pass(0.5)
  assert.equal(world.held, "copied")
})

test("what another app copies between two texts is what comes back", () => {
  const { world, loan, pass, copy } = setUp()
  loan.lend("first")
  copy("copied")
  loan.lend("second")
  pass(0.5)
  assert.equal(world.held, "copied")
})
