"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { parseSnippet, isSnippetFile } = require("../out/src/snippets/snippets")

const file = (body, header = "# key: k\n") => `# -*- mode: snippet -*-\n# name: a name\n${header}# --\n${body}`
const parsed = (body, header) => parseSnippet("file-name", file(body, header))

test("a snippet has the key and the text of its file", () => {
  assert.deepEqual(parsed("me@example.com", "# key: eml\n"), {
    key: "eml",
    text: "me@example.com",
    deletions: 2,
    left: 0,
  })
})

test("a snippet with an empty key, or none, goes by the name of its file", () => {
  assert.equal(parsed("text", "# key:\n").key, "file-name")
  assert.equal(parsed("text", "").key, "file-name")
  assert.equal(parseSnippet("untracked/inner", file("text", "")).key, "inner")
})

test("a file with no header is all text", () => {
  assert.deepEqual(parseSnippet("sig", "Regards"), { key: "sig", text: "Regards", deletions: 2, left: 0 })
})

test("line breaks around the text are dropped, and those inside it are kept", () => {
  assert.equal(parsed("\n\none\n\n  two\n").text, "one\n\n  two")
})

test("Windows line endings are read as plain line breaks", () => {
  const content = file("one\n\ntwo$0\n\n").replaceAll("\n", "\r\n")
  assert.deepEqual(parseSnippet("file-name", content), { key: "k", text: "one\n\ntwo", deletions: 0, left: 0 })
})

test("$0 says how far from the end the cursor goes, counted in characters as they are seen", () => {
  assert.deepEqual(parsed("[$0]()"), { key: "k", text: "[]()", deletions: 0, left: 3 })
  assert.deepEqual(parsed("a${0}b"), { key: "k", text: "ab", deletions: 0, left: 1 })
  assert.equal(parsed("$0 👍🏽é").left, 3)
  assert.equal(parsed("done$0").left, 0)
})

test("the characters to delete leave out the last one of the key, which never arrives", () => {
  assert.equal(parsed("text", "# key: eml\n").deletions, 2)
  assert.equal(parsed("text", "# key: 👍🏽x\n").deletions, 1)
  assert.equal(parsed("text", "# key: x\n").deletions, 0)
})

test("a snippet is turned down when its key presses and releases come to more than 1000 events", () => {
  // Beside the moves to the left, cmd+v is one press, and each character to delete another
  assert.equal(parsed(`$0${"a".repeat(499)}`).left, 499)
  assert.match(parsed(`$0${"a".repeat(500)}`).problem, /1002 events/)
  assert.equal(parsed(`$0${"a".repeat(497)}`, "# key: eml\n").left, 497)
  assert.match(parsed(`$0${"a".repeat(498)}`, "# key: eml\n").problem, /1002 events/)
  assert.equal(parsed("a".repeat(5000)).left, 0)
})

test("an escaped character stands for itself", () => {
  assert.deepEqual(parsed("\\{\\$0\\} \\`x\\` \\\\ \\n"), { key: "k", text: "{$0} `x` \\ \\n", deletions: 0, left: 0 })
})

test("a dollar sign that starts no field stands for itself", () => {
  assert.equal(parsed("$HOME costs $").text, "$HOME costs $")
})

test("a snippet that needs Emacs is turned down with the reason", () => {
  for (const body of ["[$1]($2)", "${1:title}", "${0:default}", "$0 and $0", "`(user-full-name)`", "${title}"]) {
    const { key, problem } = parsed(body)
    assert.equal(key, "k", body)
    assert.match(problem, /needs Emacs/, body)
  }
  assert.match(parsed('(insert "x")', "# key: k\n# type: command\n").problem, /needs Emacs/)
})

test("a snippet with no text, or a key that cannot be typed as one word, is turned down", () => {
  assert.match(parsed("\n").problem, /no text/)
  assert.match(parsed("$0").problem, /no text/)
  assert.match(parsed("text", "# key: two words\n").problem, /one word/)
  assert.match(parsed("text", "# key: (x\n").problem, /one word/)
})

test("hidden files and backups of an editor are not snippets", () => {
  assert.equal(isSnippetFile("eml"), true)
  assert.equal(isSnippetFile("untracked/weml.sample"), true)
  for (const path of [".DS_Store", "untracked/.yas-parents", ".git/config", "eml~", "#eml#"]) {
    assert.equal(isSnippetFile(path), false, path)
  }
})
