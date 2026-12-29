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
// so.
async function setUp() {
  const clock = createTestClock()
  const world = { screen: { brightness: 50, contrast: 70 }, commands: [], told: [] }
  const running = []
  const levels = createLunar({
    run: (...args) =>
      new Promise((resolve) => {
        world.commands.push(args.join(" "))
        running.push({ args, resolve })
      }),
    start: (print) => {
      world.print = print
      return { stop: () => {} }
    },
    after: clock.after,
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
  const finishAll = async () => {
    await settled()
    while (running.length > 0) await finishOne()
  }
  // Forgets the commands so far
  const started = async () => {
    await print(bothChanged)
    await finishAll()
    world.commands.length = 0
    world.told.length = 0
  }
  const values = () => [levels.brightness.reading()?.value, levels.contrast.reading()?.value]
  return { ...levels, world, print, finishAll, started, values }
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
