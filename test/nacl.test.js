"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { nacl } = require("../out/src/clipboard/nacl")

test("a key that would need random bytes from TweetNaCl is refused, not made weak", () => {
  assert.throws(() => nacl.box.keyPair(), /pass them in/)
})
