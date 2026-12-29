"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { setImmediate: settle } = require("node:timers/promises")
const { createLevel, turned } = require("../out/src/deck/level")

test("turning moves the value, and stops at 0 and 100", () => {
  assert.deepEqual(turned({ value: 50 }, 5), { value: 55 })
  assert.deepEqual(turned({ value: 98 }, 5), { value: 100 })
  assert.deepEqual(turned({ value: 3 }, -5), { value: 0 })
})

test("turning up unmutes, and turning down leaves it muted", () => {
  assert.deepEqual(turned({ value: 40, muted: true }, 5), { value: 45, muted: false })
  assert.deepEqual(turned({ value: 40, muted: true }, -5), { value: 35, muted: true })
})

// A device that holds a value, whose writes finish only when the test says so
function slowDevice(value) {
  const device = { value, written: [], finish: [] }
  device.read = async () => (device.value === null ? null : { value: device.value })
  device.write = (reading) =>
    new Promise((resolve, reject) => {
      device.written.push(reading.value)
      device.finish.push((error) => {
        if (error) return reject(error)
        device.value = reading.value
        resolve()
      })
    })
  return device
}

async function watched(device, options = {}) {
  const level = createLevel({ name: "Test", read: device.read, write: device.write, observe: () => {}, ...options })
  const shown = []
  level.watch(() => shown.push(level.reading()?.value ?? null))
  await settle()
  return { level, shown }
}

test("a level has no reading until it is watched, and then the one its device gives", async () => {
  const device = slowDevice(80)
  const level = createLevel({ name: "Test", read: device.read, write: device.write, observe: () => {} })
  assert.equal(level.reading(), null)
  level.watch(() => {})
  await settle()
  assert.deepEqual(level.reading(), { value: 80 })
})

test("a level starts observing its device once, with its first listener", async () => {
  let observed = 0
  const { level } = await watched(slowDevice(80), { observe: () => observed++ })
  level.watch(() => {})
  assert.equal(observed, 1)
})

test("quick turns show at once, and are written as the first and then the last", async () => {
  const device = slowDevice(80)
  const { level, shown } = await watched(device)
  level.change(-5)
  level.change(-5)
  level.change(-5)
  assert.deepEqual(shown, [80, 75, 70, 65])
  assert.deepEqual(device.written, [75])

  device.finish[0]()
  await settle()
  assert.deepEqual(device.written, [75, 65])
  device.finish[1]()
  await settle()
  assert.deepEqual(device.written, [75, 65])
  assert.deepEqual(shown, [80, 75, 70, 65])
})

test("after a write, the level shows what the device kept", async () => {
  const device = slowDevice(80)
  const { level } = await watched(device)
  level.change(5)
  device.finish[0]()
  device.value = 80
  await settle()
  assert.deepEqual(level.reading(), { value: 80 })
})

test("a change made elsewhere is shown, and one that changes nothing tells nobody", async () => {
  const device = slowDevice(80)
  let changed
  const { shown } = await watched(device, { observe: (refresh) => (changed = refresh) })
  device.value = 30
  changed()
  await settle()
  changed()
  await settle()
  assert.deepEqual(shown, [80, 30])
})

test("a change made elsewhere does not move a value that is being turned", async () => {
  const device = slowDevice(80)
  let changed
  const { level } = await watched(device, { observe: (refresh) => (changed = refresh) })
  level.change(-5)
  changed()
  await settle()
  assert.deepEqual(level.reading(), { value: 75 })
})

// A device that is written at once, whose reads finish only when the test says so
function slowToRead(value) {
  const device = { value, finish: [] }
  device.read = () => {
    const read = { value: device.value }
    return new Promise((resolve) => device.finish.push(() => resolve(read)))
  }
  device.write = async (reading) => {
    device.value = reading.value
  }
  device.finishReads = async () => {
    for (const finish of device.finish.splice(0)) finish()
    await settle()
  }
  return device
}

test("a read that began before a turn does not undo it", async () => {
  const device = slowToRead(50)
  let changed
  const { level } = await watched(device, { observe: (refresh) => (changed = refresh) })
  await device.finishReads()

  changed()
  const finishOldRead = device.finish.shift()
  level.change(5)
  await settle()
  await device.finishReads()
  finishOldRead()
  await settle()
  await device.finishReads()
  assert.deepEqual(level.reading(), { value: 55 })
})

test("a change made elsewhere while a write is read back is shown", async () => {
  const device = slowToRead(50)
  let changed
  const { level, shown } = await watched(device, { observe: (refresh) => (changed = refresh) })
  await device.finishReads()

  level.change(5)
  await settle()
  device.value = 70
  changed()
  await device.finishReads()
  await device.finishReads()
  assert.deepEqual(level.reading(), { value: 70 })
  assert.deepEqual(shown, [50, 55, 70])
})

test("a write that fails is reported, and the level goes back to what the device has", async () => {
  const device = slowDevice(80)
  const failures = []
  const { level } = await watched(device, { reportFailure: (message) => failures.push(message) })
  level.change(-5)
  device.finish[0](new Error("no answer"))
  await settle()
  assert.deepEqual(level.reading(), { value: 80 })
  assert.deepEqual(failures, ["Could not set Test: Error: no answer"])

  level.change(-5)
  assert.deepEqual(device.written, [75, 75])
})

test("a turn made during a write that fails is still written", async () => {
  const device = slowDevice(50)
  const { level } = await watched(device, { reportFailure: () => {} })
  level.change(5)
  level.change(5)
  device.finish[0](new Error("no answer"))
  await settle()
  assert.deepEqual(device.written, [55, 60])

  device.finish[1]()
  await settle()
  assert.deepEqual(level.reading(), { value: 60 })
})

test("a read that fails is reported, and leaves no reading", async () => {
  const failures = []
  const device = slowDevice(80)
  device.read = async () => {
    throw new Error("gone")
  }
  const { level } = await watched(device, { reportFailure: (message) => failures.push(message) })
  assert.equal(level.reading(), null)
  assert.deepEqual(failures, ["Could not read Test: Error: gone"])
})

test("turning a device without the value writes nothing", async () => {
  const device = slowDevice(null)
  const { level } = await watched(device)
  level.change(5)
  assert.deepEqual(device.written, [])
})

test("a listener that throws does not keep the others from hearing", async () => {
  const device = slowDevice(80)
  const level = createLevel({
    name: "Test",
    read: device.read,
    write: device.write,
    observe: () => {},
    reportFailure: () => {},
  })
  let heard = 0
  level.watch(() => {
    throw new Error("listener")
  })
  level.watch(() => heard++)
  await settle()
  assert.equal(heard, 1)
})

test("a read that keeps failing is reported once, and again only after one that worked", async () => {
  const failures = []
  const device = slowDevice(80)
  let works = false
  let refresh
  const { level } = await watched(
    {
      read: async () => {
        if (!works) throw new Error("gone")
        return device.read()
      },
      write: device.write,
    },
    { observe: (again) => (refresh = again), reportFailure: (message) => failures.push(message) },
  )
  const readAgain = async (working) => {
    works = working
    refresh()
    await settle()
  }

  await readAgain(false)
  assert.equal(failures.length, 1)
  await readAgain(true)
  assert.deepEqual(level.reading(), { value: 80 })
  await readAgain(false)
  assert.equal(failures.length, 2)
})
