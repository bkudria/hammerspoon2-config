"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createUnlocked } = require("../out/src/clipboard/unlocked")

const key = new Uint8Array([1])

// A history that takes a key to read, and a keychain that answers only when the test says so
function setUp() {
  const world = { time: 0, asked: [], choosers: [], timers: [], reads: 0, locks: 0 }
  const unlocked = createUnlocked({
    seconds: 300,
    askForKey: () => new Promise((resolve, reject) => world.asked.push({ resolve, reject })),
    read: () => {
      world.reads += 1
      return { clips: [{ text: "copied", at: 1 }], richOf: () => ({ html: "<b>copied</b>" }) }
    },
    show: (onHide) => {
      const chooser = { open: true }
      chooser.hide = () => {
        chooser.open = false
        onHide()
      }
      world.choosers.push(chooser)
      return chooser
    },
    after: (seconds, action) => {
      const timer = { at: world.time + seconds * 1000, action, stopped: false }
      world.timers.push(timer)
      return { stop: () => (timer.stopped = true) }
    },
    now: () => world.time,
    onLock: () => (world.locks += 1),
  })

  const texts = () => unlocked.search("", 10).map(({ text }) => text)
  const open = () => world.choosers.filter((chooser) => chooser.open).length
  // Moves the time on, and runs the timers that have come due
  const pass = (seconds) => {
    world.time += seconds * 1000
    for (const timer of world.timers.filter(({ at, stopped }) => !stopped && at <= world.time)) {
      timer.stopped = true
      timer.action()
    }
  }
  const unlock = async () => {
    const toggled = unlocked.toggle()
    world.asked.at(-1).resolve(key)
    await toggled
  }
  return { world, unlocked, texts, open, pass, unlock }
}

test("the history opens once the keychain gives the key", async () => {
  const { world, unlocked, texts, open } = setUp()
  const toggled = unlocked.toggle()
  assert.equal(open(), 0)
  assert.deepEqual(texts(), [])

  world.asked[0].resolve(key)
  await toggled
  assert.equal(open(), 1)
  assert.deepEqual(texts(), ["copied"])
  assert.deepEqual(unlocked.richOf({ text: "copied", at: 1 }), { html: "<b>copied</b>" })
})

test("cancelling leaves the history closed, and it can be asked for again", async () => {
  const { world, unlocked, open, unlock } = setUp()
  const toggled = unlocked.toggle()
  world.asked[0].resolve(null)
  await toggled
  assert.equal(world.reads, 0)
  assert.equal(open(), 0)

  await unlock()
  assert.equal(open(), 1)
})

test("a keychain that fails is reported, and can be asked again", async () => {
  const { world, unlocked, open, unlock } = setUp()
  const toggled = unlocked.toggle()
  world.asked[0].reject(new Error("no key"))
  await assert.rejects(toggled, /no key/)

  await unlock()
  assert.equal(open(), 1)
})

test("asking again while the keychain is waiting does not ask it twice", async () => {
  const { world, unlocked } = setUp()
  void unlocked.toggle()
  await unlocked.toggle()
  assert.equal(world.asked.length, 1)
})

test("toggling closes an open chooser, and opens it again without the keychain", async () => {
  const { world, unlocked, open, unlock } = setUp()
  await unlock()
  await unlocked.toggle()
  assert.equal(open(), 0)
  await unlocked.toggle()
  assert.equal(open(), 1)
  assert.equal(world.asked.length, 1)
})

test("a lock forgets the clips and closes the chooser", async () => {
  const { world, unlocked, texts, open, unlock } = setUp()
  await unlock()
  unlocked.lock()
  assert.equal(open(), 0)
  assert.deepEqual(texts(), [])
  assert.equal(unlocked.richOf({ text: "copied", at: 1 }), null)

  void unlocked.toggle()
  assert.equal(world.asked.length, 2)
})

test("the history locks once it has gone unused for its time, and each use starts the time again", async () => {
  const { unlocked, texts, open, pass, unlock } = setUp()
  await unlock()
  pass(200)
  unlocked.used()
  pass(200)
  assert.equal(open(), 1)
  pass(100)
  assert.equal(open(), 0)
  assert.deepEqual(texts(), [])
})

test("the time is up even when the timer is late", async () => {
  const { world, unlocked, unlock } = setUp()
  await unlock()
  await unlocked.toggle()
  world.time += 300_000
  void unlocked.toggle()
  assert.equal(world.asked.length, 2)
})

// An unlocked history with its chooser open, whose time has passed without its timer firing
async function setUpLate() {
  const all = setUp()
  await all.unlock()
  all.world.time += 300_000
  return all
}

test("an open chooser finds nothing and reads no formatting once the time is up, even when the timer is late", async () => {
  const { unlocked, texts } = await setUpLate()
  assert.deepEqual(texts(), [])
  assert.equal(unlocked.richOf({ text: "copied", at: 1 }), null)
})

test("a use in time is accepted, and one after the time is up locks the history, even when the timer is late", async () => {
  const { world, unlocked, texts, open, unlock } = setUp()
  await unlock()
  world.time += 299_999
  assert.equal(unlocked.used(), true)
  world.time += 300_000
  const { locks } = world
  assert.equal(unlocked.used(), false)
  assert.equal(world.locks, locks + 1)
  assert.equal(open(), 0)
  assert.equal(unlocked.used(), false)
  assert.deepEqual(texts(), [])
})

test("closing the chooser after the time is up locks the history, even when the timer is late", async () => {
  const { world, unlocked, texts, open } = await setUpLate()
  world.choosers[0].hide()
  assert.equal(unlocked.used(), false)
  assert.deepEqual(texts(), [])

  void unlocked.toggle()
  assert.equal(open(), 0)
  assert.equal(world.asked.length, 2)
})

test("a copy joins the clips only while the history is unlocked", async () => {
  const { unlocked, texts, unlock } = setUp()
  unlocked.add({ text: "while locked", at: 2 })
  assert.deepEqual(texts(), [])
  await unlock()
  unlocked.add({ text: "newer", at: 3 })
  assert.deepEqual(texts(), ["newer", "copied"])
})

test("a key that arrives after a lock leaves the history closed", async () => {
  const { world, unlocked, texts, open } = setUp()
  const toggled = unlocked.toggle()
  unlocked.lock()
  world.asked[0].resolve(key)
  await toggled
  assert.equal(world.reads, 0)
  assert.equal(open(), 0)
  assert.deepEqual(texts(), [])
})

test("after a lock the keychain can be asked again at once, and only its new answer opens the history", async () => {
  const { world, unlocked, open } = setUp()
  const before = unlocked.toggle()
  unlocked.lock()
  const after = unlocked.toggle()
  assert.equal(world.asked.length, 2)

  world.asked[0].resolve(key)
  await before
  assert.equal(open(), 0)
  await unlocked.toggle()
  assert.equal(world.asked.length, 2)

  world.asked[1].resolve(key)
  await after
  assert.equal(open(), 1)
})

test("whatever locks the history reports it, and closing the chooser does not", async () => {
  const { world, unlocked, pass, unlock } = setUp()
  await unlock()
  const before = world.locks
  await unlocked.toggle()
  assert.equal(world.locks, before)
  unlocked.lock()
  assert.equal(world.locks, before + 1)

  await unlock()
  const reopened = world.locks
  pass(300)
  assert.equal(world.locks, reopened + 1)
})
