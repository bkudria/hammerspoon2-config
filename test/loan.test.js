"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createLoan } = require("../out/src/snippets/loan")
const { createTestClock } = require("./support/test-clock")

// A clipboard that holds "original", and a clock that moves only when the test says so.
// The next write can be refused, before the clipboard is touched or after it was cleared.
// Another app can copy something right after the next read or write.
function setUp() {
  const clock = createTestClock()
  const world = { held: "original", changeCount: 7, refuse: null, afterRead: null, afterWrite: null }
  const change = (held) => {
    world.held = held
    world.changeCount += 1
  }
  const interrupt = (moment) => {
    const other = world[moment]
    world[moment] = null
    other?.()
  }
  const loan = createLoan({
    seconds: 0.5,
    after: clock.after,
    changeCount: () => world.changeCount,
    read: () => {
      const { held } = world
      interrupt("afterRead")
      return held
    },
    write: (text) => {
      const { refuse } = world
      world.refuse = null
      if (refuse !== "untouched") change(refuse === "cleared" ? null : text)
      interrupt("afterWrite")
      return refuse === null
    },
    putBack: change,
  })
  return { world, loan, pass: clock.pass, copy: change }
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

test("the original can be put back before the delay is over, and only once", () => {
  const { world, loan, pass } = setUp()
  loan.lend("first")
  loan.end()
  assert.equal(world.held, "original")
  const { changeCount } = world
  pass(1)
  assert.equal(world.changeCount, changeCount)
})

test("ending early leaves alone what another app copied, and a clipboard that was not lent", () => {
  const { world, loan, copy } = setUp()
  loan.end()
  assert.equal(world.changeCount, 7)
  loan.lend("first")
  copy("copied")
  loan.end()
  assert.equal(world.held, "copied")
})

for (const moment of ["afterRead", "afterWrite"]) {
  test(`what another app copies ${moment === "afterRead" ? "before" : "after"} the text is written stays, and the text is not lent`, () => {
    const { world, loan, pass, copy } = setUp()
    world[moment] = () => copy("copied")
    assert.throws(() => loan.lend("first"), /something else was copied/)
    assert.equal(world.held, "copied")
    pass(0.5)
    assert.equal(world.held, "copied")
  })
}

test("what another app copies after a refused text stays", () => {
  const { world, loan, pass, copy } = setUp()
  world.refuse = "cleared"
  world.afterWrite = () => copy("copied")
  assert.throws(() => loan.lend("first"))
  pass(0.5)
  assert.equal(world.held, "copied")
})

test("a second text that another copy interrupts leaves that copy alone", () => {
  const { world, loan, pass, copy } = setUp()
  loan.lend("first")
  world.afterWrite = () => copy("copied")
  assert.throws(() => loan.lend("second"), /something else was copied/)
  pass(0.5)
  assert.equal(world.held, "copied")
})
