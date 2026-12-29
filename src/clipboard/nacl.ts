type Nacl = typeof import("tweetnacl")

// The path is from out/src/clipboard: Hammerspoon 2 doesn't look names up in node_modules
declare const require: (path: string) => unknown

// TweetNaCl looks for a source of random bytes as it loads, and Hammerspoon 2 has none that it knows.
// This one refuses, so a call that would need randomness fails instead of getting a weak key.
function load(): Nacl {
  const scope = globalThis as { self?: unknown }
  const before = Object.getOwnPropertyDescriptor(scope, "self")
  const refuse = (): never => {
    throw new Error("TweetNaCl has no random bytes here: pass them in")
  }
  Object.defineProperty(scope, "self", { value: { crypto: { getRandomValues: refuse } }, configurable: true })
  try {
    return require("../../../node_modules/tweetnacl/nacl-fast.js") as Nacl
  } finally {
    if (before) Object.defineProperty(scope, "self", before)
    else delete scope.self
  }
}

export const nacl = load()
