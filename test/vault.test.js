"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { randomBytes } = require("node:crypto")
const {
  keyPair,
  startSession,
  openSession,
  encrypt,
  decrypt,
  toHex,
  fromHex,
  drawFrom,
} = require("../out/src/clipboard/vault")

const random = (length) => new Uint8Array(randomBytes(length))

test("what a session encrypts can be read with the private key", () => {
  const { publicKey, privateKey } = keyPair(random)
  const session = startSession(publicKey, random)
  const box = encrypt(session.key, 0, 'const π = "3.14" 🥧')

  const key = openSession(session.sealedKey, privateKey)
  assert.equal(decrypt(key, 0, box), 'const π = "3.14" 🥧')
})

test("another private key does not open the session", () => {
  const { publicKey } = keyPair(random)
  const { sealedKey } = startSession(publicKey, random)
  assert.equal(openSession(sealedKey, keyPair(random).privateKey), null)
})

test("a box that was altered, or moved to another place in its session, is refused", () => {
  const { key } = startSession(keyPair(random).publicKey, random)
  const box = encrypt(key, 3, "clip")
  assert.equal(decrypt(key, 4, box), null)

  const altered = Uint8Array.from(box)
  altered[altered.length - 1] ^= 1
  assert.equal(decrypt(key, 3, altered), null)
})

test("the same text encrypts differently each time in a session", () => {
  const { key } = startSession(keyPair(random).publicKey, random)
  assert.notDeepEqual(encrypt(key, 0, "clip"), encrypt(key, 1, "clip"))
})

test("each session has its own key", () => {
  const { publicKey } = keyPair(random)
  assert.notDeepEqual(startSession(publicKey, random).key, startSession(publicKey, random).key)
})

test("half of a surrogate pair, which UTF-8 cannot hold, is replaced and the rest is kept", () => {
  const { key } = startSession(keyPair(random).publicKey, random)
  assert.equal(decrypt(key, 0, encrypt(key, 0, "cut \ud83e")), "cut \ufffd")
})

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
