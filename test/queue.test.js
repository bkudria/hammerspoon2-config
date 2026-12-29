"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { createQueue } = require("../out/src/deck/queue")

test("a task starts only when the one before it has ended, and each gets its own result", async () => {
  const inTurn = createQueue()
  const happened = []
  const task = (name) => async () => {
    happened.push(`${name} starts`)
    await Promise.resolve()
    happened.push(`${name} ends`)
    return name
  }
  assert.deepEqual(await Promise.all([inTurn(task("a")), inTurn(task("b"))]), ["a", "b"])
  assert.deepEqual(happened, ["a starts", "a ends", "b starts", "b ends"])
})

test("a task that fails fails for its caller alone, and the next one runs", async () => {
  const inTurn = createQueue()
  const failing = inTurn(async () => {
    throw new Error("no")
  })
  const next = inTurn(async () => "ran")
  await assert.rejects(failing, /no/)
  assert.equal(await next, "ran")
})
