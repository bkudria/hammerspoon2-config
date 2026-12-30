"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { drawFrom, fromHex, toHex } = require("../out/src/clipboard/bytes")

test("bytes survive being written as hex", () => {
  const bytes = Uint8Array.of(0, 1, 15, 16, 255)
  assert.equal(toHex(bytes), "00010f10ff")
  assert.deepEqual(fromHex("00010f10ff"), bytes)
})

test("text that is not hex is refused", () => {
  assert.throws(() => fromHex("0g"))
  assert.throws(() => fromHex("123"))
})

test("random bytes from a pool are handed out once, and run out", () => {
  const draw = drawFrom(Uint8Array.of(1, 2, 3, 4, 5))
  assert.deepEqual(draw(2), Uint8Array.of(1, 2))
  assert.deepEqual(draw(3), Uint8Array.of(3, 4, 5))
  assert.throws(() => draw(1))
})
