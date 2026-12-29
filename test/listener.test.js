"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createListener } = require("../out/src/deck/listener")
const { createOutputReader } = require("../out/src/deck/lunar")
const { createQueue } = require("../out/src/deck/queue")

const settled = () => new Promise(setImmediate)

// A listener that shares a queue with commands. It prints and exits only when the test says so, and time passes likewise.
async function setUp() {
  const world = { time: 0, timers: [], listeners: [], changed: [], lost: [], ran: [] }
  const inTurn = createQueue()
  const listen = createListener({
    start: (print, exit) => {
      const listener = { print, exit, stops: 0 }
      world.listeners.push(listener)
      return { stop: () => (listener.stops += 1) }
    },
    reader: (onWholeLine) => createOutputReader(onWholeLine, (property) => world.changed.push(property)),
    inTurn,
    after: (seconds, action) => {
      const timer = { at: world.time + seconds, action, stopped: false }
      world.timers.push(timer)
      return { stop: () => (timer.stopped = true) }
    },
    answerSeconds: 5,
    retrySeconds: 10,
    onLost: (reason) => world.lost.push(reason),
  })
  const pass = async (seconds) => {
    world.time += seconds
    for (const timer of world.timers.filter(({ at, stopped }) => !stopped && at <= world.time)) {
      timer.stopped = true
      timer.action()
    }
    await settled()
  }
  const command = async (name) => {
    void inTurn(async () => world.ran.push(name))
    await settled()
  }
  listen()
  await settled()
  return { world, pass, command }
}

test("commands wait for the listener's first whole line, however it is cut, and then it is left to run", async () => {
  const { world, pass, command } = await setUp()
  const [listener] = world.listeners
  await command("read")
  listener.print('{"bri')
  await settled()
  assert.deepEqual(world.ran, [])

  listener.print('ghtness": 1}\n')
  await settled()
  assert.deepEqual(world.ran, ["read"])
  assert.deepEqual(world.changed, ["brightness"])

  await pass(60)
  assert.equal(listener.stops, 0)
  assert.equal(world.listeners.length, 1)
})

test("a listener that prints no whole line in time is stopped, and commands wait until it has exited", async () => {
  const { world, pass, command } = await setUp()
  const [listener] = world.listeners
  await command("read")
  listener.print('{"bri')
  await pass(5)
  assert.equal(listener.stops, 1)
  assert.deepEqual(world.ran, [])

  listener.print('ghtness": 1}\n')
  await settled()
  assert.deepEqual(world.ran, [])

  listener.exit("signal 15")
  await settled()
  assert.deepEqual(world.ran, ["read"])
  assert.deepEqual(world.lost, [])
})

test("a stopped listener is tried again later, in a turn of its own", async () => {
  const { world, pass, command } = await setUp()
  await pass(5)
  world.listeners[0].exit("signal 15")
  await pass(9)
  assert.equal(world.listeners.length, 1)
  await pass(1)
  assert.equal(world.listeners.length, 2)

  await command("read")
  assert.deepEqual(world.ran, [])
  world.listeners[1].print('{"contrast": 1}\n')
  await settled()
  assert.deepEqual(world.ran, ["read"])
  assert.equal(world.listeners[1].stops, 0)
})

test("a listener that goes away is reported once, however many tries it takes to come back", async () => {
  const { world, pass, command } = await setUp()
  world.listeners[0].print('{"contrast": 1}\n')
  world.listeners[0].exit("exit 1")
  await pass(10)
  world.listeners[1].exit("exit 1")
  await command("read")
  assert.deepEqual(world.ran, ["read"])
  await pass(10)
  assert.equal(world.listeners.length, 3)
  assert.equal(world.listeners[1].stops, 0)
  assert.deepEqual(world.lost, ["exit 1"])
})
