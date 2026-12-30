export type RandomBytes = (length: number) => Uint8Array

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
