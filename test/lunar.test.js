"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { average, createLunar, createOutputReader, takeLines } = require("../out/src/deck/lunar")
const { createTestClock } = require("./support/test-clock")

const displays = JSON.stringify({
  "serial-1": { name: "One", brightness: 60, contrast: 80 },
  "serial-2": { name: "Two", brightness: 41, contrast: 70 },
})

test("screens that differ read as their average, in whole numbers", () => {
  assert.equal(average(displays, "brightness"), 51)
  assert.equal(average(displays, "contrast"), 75)
})

test("no screens, or none with the property, give no value", () => {
  assert.equal(average("{}", "brightness"), null)
  assert.equal(average('{"serial-1":{"name":"One"}}', "brightness"), null)
})

test("output that does not describe screens is an error", () => {
  assert.throws(() => average("Lunar is not running", "brightness"))
  assert.throws(() => average("null", "brightness"), /unexpected/)
})

test("lines are taken whole, and the start of the next one is kept for later", () => {
  assert.deepEqual(takeLines('{"bri' + 'ghtness": 1}\n{"contrast": 0.5}\n{"vol'), {
    lines: ['{"brightness": 1}', '{"contrast": 0.5}'],
    rest: '{"vol',
  })
})

test("each property that whole lines name is reported once for each piece of output", () => {
  const changed = []
  const read = createOutputReader(
    () => {},
    (property) => changed.push(property),
  )

  read('{"brightness": 1}\n{"brightness": 0.9}\n{"volume": 1}\n{"contr')
  assert.deepEqual(changed, ["brightness"])

  read('ast": 0.5}\n')
  assert.deepEqual(changed, ["brightness", "contrast"])
})

const settled = () => new Promise(setImmediate)
const query = "displays --json"
const bothChanged = '{"brightness": 0.5}\n{"contrast": 0.8}\n'

// Both levels, watched, of a Lunar with one screen. Its listener prints, and its commands end, only when the test says
// so, and time passes likewise.
async function setUp() {
  const clock = createTestClock()
  const world = { screen: { brightness: 50, contrast: 70 }, commands: [], failures: [], told: [] }
  const running = []
  const levels = createLunar({
    run: (...args) =>
      new Promise((resolve, reject) => {
        world.commands.push(args.join(" "))
        running.push({ args, resolve, reject })
      }),
    start: (print, exit) => {
      world.print = print
      world.exit = exit
      return { stop: () => {} }
    },
    after: clock.after,
    reportFailure: (message) => world.failures.push(message),
  })
  for (const name of ["brightness", "contrast"]) levels[name].watch(() => world.told.push(name))
  await settled()

  const print = async (output) => {
    world.print(output)
    await settled()
  }
  const finishOne = async () => {
    const { args, resolve } = running.shift()
    const [, , property, value] = args
    if (property) world.screen[property] = Number(value)
    resolve(JSON.stringify({ one: world.screen }))
    await settled()
  }
  const failOne = async () => {
    running.shift().reject(new Error("no answer"))
    await settled()
  }
  const finishAll = async () => {
    await settled()
    while (running.length > 0) await finishOne()
  }
  const pass = async (seconds) => {
    clock.pass(seconds)
    await settled()
  }
  // Forgets the commands so far
  const started = async () => {
    await print(bothChanged)
    await finishAll()
    world.commands.length = 0
    world.told.length = 0
  }
  const values = () => [levels.brightness.reading()?.value, levels.contrast.reading()?.value]
  return { ...levels, world, print, finishOne, failOne, finishAll, pass, started, values }
}

test("nothing is asked of Lunar before its listener has printed a line, and then both levels are read", async () => {
  const { world, print, finishAll, values } = await setUp()
  assert.deepEqual(world.commands, [])
  await print(bothChanged)
  await finishAll()
  assert.deepEqual(values(), [50, 70])
  assert.deepEqual(world.told, ["brightness", "contrast"])
})

test("a change that comes while the levels are read is read after it", async () => {
  const { world, print, finishAll, started, values } = await setUp()
  await started()
  await print('{"brightness": 0.6}\n')
  world.screen = { brightness: 60, contrast: 70 }
  await print('{"brightness": 0.7}\n')
  world.screen = { brightness: 70, contrast: 70 }
  await finishAll()
  assert.deepEqual(world.commands, [query, query])
  assert.deepEqual(values(), [70, 70])
})

test("a turned level is written, and only then read, while the other waits its turn", async () => {
  const { world, brightness, contrast, finishAll, started, values } = await setUp()
  await started()
  brightness.change(5)
  contrast.change(-5)
  await finishAll()
  const at = (command) => world.commands.indexOf(command)
  assert.deepEqual(world.commands.slice(0, 2), ["displays all brightness 55", "displays all contrast 65"])
  assert.ok(at(query) > at("displays all brightness 55"))
  assert.ok(world.commands.lastIndexOf(query) > at("displays all contrast 65"))
  assert.deepEqual(values(), [55, 65])
})

test("both levels start from one reading, when the listener prints all its values at once", async () => {
  const { world, print, finishAll, values } = await setUp()
  await print(bothChanged)
  await finishAll()
  assert.deepEqual(world.commands, [query])
  assert.deepEqual(values(), [50, 70])
})

test("a value that the listener prints once the first reading has begun is read again", async () => {
  const { world, print, finishAll, values } = await setUp()
  await print('{"brightness": 0.5}\n')
  await print('{"contrast": 0.8}\n')
  world.screen = { brightness: 50, contrast: 80 }
  await finishAll()
  assert.deepEqual(world.commands, [query, query])
  assert.deepEqual(values(), [50, 80])
})

test("a change of both levels takes one reading", async () => {
  const { world, print, finishAll, started, values } = await setUp()
  await started()
  world.screen = { brightness: 20, contrast: 30 }
  await print(bothChanged)
  await finishAll()
  assert.deepEqual(world.commands, [query])
  assert.deepEqual(values(), [20, 30])
})

test("a level that changes while a reading for the other is under way gets a reading of its own", async () => {
  const { world, print, finishAll, started, values } = await setUp()
  await started()
  await print('{"brightness": 0.6}\n')
  world.screen = { brightness: 50, contrast: 90 }
  await print('{"contrast": 0.9}\n')
  await finishAll()
  assert.deepEqual(world.commands, [query, query])
  assert.deepEqual(values(), [50, 90])
})

test("a reading that waits behind a write serves a change that comes meanwhile, and sees both", async () => {
  const { world, brightness, print, finishOne, finishAll, started, values } = await setUp()
  await started()
  brightness.change(5)
  await settled()
  await print('{"contrast": 0.9}\n')
  world.screen.contrast = 90
  await print('{"contrast": 0.95}\n')
  world.screen.contrast = 95
  await finishOne()
  await finishAll()
  assert.equal(world.commands[0], "displays all brightness 55")
  assert.equal(world.commands[1], query)
  assert.deepEqual(values(), [55, 95])
})

test("a shared reading that fails is reported for both levels, and tried again once for both", async () => {
  const { world, print, failOne, finishAll, pass, values } = await setUp()
  await print(bothChanged)
  await failOne()
  assert.deepEqual(world.commands, [query])
  assert.deepEqual(world.failures, [
    "Could not read brightness: Error: no answer",
    "Could not read contrast: Error: no answer",
  ])
  await pass(10)
  await finishAll()
  assert.deepEqual(world.commands, [query, query])
  assert.deepEqual(values(), [50, 70])
})

test("a level that is read before its retry is due is not read again by it", async () => {
  const { world, print, failOne, finishAll, pass, values } = await setUp()
  await print(bothChanged)
  await failOne()
  await pass(3)
  await print(bothChanged)
  await finishAll()
  await pass(10)
  await finishAll()
  assert.deepEqual(world.commands, [query, query])
  assert.deepEqual(values(), [50, 70])
})

test("a level that has not been read since it failed keeps its retry when the other is read", async () => {
  const { world, print, failOne, finishAll, pass, values } = await setUp()
  await print(bothChanged)
  await failOne()
  await pass(3)
  await print('{"brightness": 0.5}\n')
  await finishAll()
  assert.deepEqual(values(), [50, undefined])
  await pass(7)
  await finishAll()
  assert.deepEqual(world.commands, [query, query, query])
  assert.deepEqual(values(), [50, 70])
})

test("the loss of the listener is reported", async () => {
  const { world, started } = await setUp()
  await started()
  world.exit("exit 1")
  assert.deepEqual(world.failures, ["Lunar stopped reporting changes: exit 1"])
})
