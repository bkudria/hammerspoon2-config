import { nacl } from "./nacl"

// Text is encrypted with the key of a session, and the session's key is sealed with a public key. So writing
// needs no secret from the keychain, and reading what earlier sessions wrote needs the private key.

export type RandomBytes = (length: number) => Uint8Array

export interface KeyPair {
  publicKey: Uint8Array
  privateKey: Uint8Array
}

export interface Session {
  key: Uint8Array
  sealedKey: Uint8Array
}

const keyLength = nacl.box.secretKeyLength
const publicKeyLength = nacl.box.publicKeyLength

export function keyPair(random: RandomBytes): KeyPair {
  const { publicKey, secretKey } = nacl.box.keyPair.fromSecretKey(random(keyLength))
  return { publicKey, privateKey: secretKey }
}

// A key encrypts one message for each place in its session, so the place alone makes a nonce that is never reused
function nonceFor(place: number): Uint8Array {
  const nonce = new Uint8Array(nacl.secretbox.nonceLength)
  new DataView(nonce.buffer).setBigUint64(0, BigInt(place))
  return nonce
}

// The key pair made for the seal is used once, which is what lets its nonce be fixed
const sealNonce = new Uint8Array(nacl.box.nonceLength)

export function startSession(publicKey: Uint8Array, random: RandomBytes): Session {
  const key = random(nacl.secretbox.keyLength)
  const once = keyPair(random)
  const box = nacl.box(key, sealNonce, publicKey, once.privateKey)
  const sealedKey = new Uint8Array(publicKeyLength + box.length)
  sealedKey.set(once.publicKey)
  sealedKey.set(box, publicKeyLength)
  return { key, sealedKey }
}

// The session's key, or null when the private key is not the one it was sealed for
export function openSession(sealedKey: Uint8Array, privateKey: Uint8Array): Uint8Array | null {
  const oncePublicKey = sealedKey.slice(0, publicKeyLength)
  return nacl.box.open(sealedKey.slice(publicKeyLength), sealNonce, oncePublicKey, privateKey)
}

// Hammerspoon 2 has no TextEncoder or TextDecoder
function toUtf8(text: string): Uint8Array {
  const bytes = unescape(encodeURIComponent(text.toWellFormed()))
  return Uint8Array.from(bytes, (byte) => byte.charCodeAt(0))
}

const chunkLength = 8192

function fromUtf8(bytes: Uint8Array): string {
  let binary = ""
  for (let start = 0; start < bytes.length; start += chunkLength) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkLength))
  }
  return decodeURIComponent(escape(binary))
}

export function encrypt(key: Uint8Array, place: number, text: string): Uint8Array {
  return nacl.secretbox(toUtf8(text), nonceFor(place), key)
}

// The text, or null when the box was altered or was not made with this key for this place
export function decrypt(key: Uint8Array, place: number, box: Uint8Array): string | null {
  const bytes = nacl.secretbox.open(box, nonceFor(place), key)
  return bytes && fromUtf8(bytes)
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export function fromHex(hex: string): Uint8Array {
  if (!/^([0-9a-f]{2})*$/.test(hex)) throw new Error("Not bytes written as hex")
  return Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16))
}

// Hands out bytes that were random to begin with, each of them once
export function drawFrom(pool: Uint8Array): RandomBytes {
  let drawn = 0
  return (length) => {
    if (drawn + length > pool.length) throw new Error("Out of random bytes")
    drawn += length
    return pool.slice(drawn - length, drawn)
  }
}
