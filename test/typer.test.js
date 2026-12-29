"use strict"

const test = require("node:test")
const assert = require("node:assert/strict")
const { wordAfter, collectSnippets, keysBefore } = require("../out/src/typer")

const press = (characters, flags = []) => ({ characters, flags, isDelete: false })
const erase = (flags = []) => ({ characters: "\u007f", flags, isDelete: true })
const wordOf = (...presses) => presses.reduce(wordAfter, "")
const typing = (text) => [...text].map((character) => press(character))

test("a word grows with each character, capitals and symbols included", () => {
  assert.equal(wordOf(...typing("em"), press("L", ["shift", "leftShift"]), press("@", ["shift"])), "emL@")
  assert.equal(wordOf(press("a"), press("–", ["alt"])), "a–")
})

test("a space, Return, Tab, Escape or an arrow starts a new word", () => {
  for (const key of [" ", "\r", "\t", "\u001b", "\u001c", "\uf702", "\u00a0"]) {
    assert.equal(wordOf(...typing("foo"), press(key), ...typing("eml")), "eml", JSON.stringify(key))
  }
})

test("an opening bracket or quote starts a new word, and other punctuation does not", () => {
  assert.equal(wordOf(...typing("foo(eml")), "eml")
  assert.equal(wordOf(...typing('"eml')), "eml")
  assert.equal(wordOf(...typing("mail.eml")), "mail.eml")
})

test("delete takes off the last character, as it is seen", () => {
  assert.equal(wordOf(...typing("emk"), erase()), "em")
  assert.equal(wordOf(press("a"), press("👍🏽"), erase(["shift"])), "a")
  assert.equal(wordOf(erase(), ...typing("eml")), "eml")
})

test("a shortcut starts a new word, as does deleting by the word or line", () => {
  assert.equal(wordOf(...typing("em"), press("v", ["cmd", "leftCmd"])), "")
  assert.equal(wordOf(...typing("em"), press("a", ["ctrl"])), "")
  assert.equal(wordOf(...typing("em"), erase(["alt"])), "")
  assert.equal(wordOf(...typing("em"), erase(["cmd"])), "")
})

test("a key that types nothing starts a new word", () => {
  assert.equal(wordOf(...typing("em"), press(null)), "")
  assert.equal(wordOf(...typing("em"), press("")), "")
})

test("the characters to delete leave out the last one, which never arrives", () => {
  assert.equal(keysBefore("eml"), 2)
  assert.equal(keysBefore("👍🏽x"), 1)
  assert.equal(keysBefore("x"), 0)
})

test("snippets are found by key, and the files that cannot be used are listed", () => {
  const { snippets, problems } = collectSnippets([
    { path: "eml", content: "me@example.com" },
    { path: "link", content: "[$1]($2)" },
    { path: "unread", content: null },
  ])
  assert.deepEqual([...snippets.keys()], ["eml"])
  assert.equal(snippets.get("eml").text, "me@example.com")
  assert.equal(problems.length, 2)
  assert.match(problems[0], /^link: .*needs Emacs/)
  assert.match(problems[1], /^unread: .*could not be read/)
})

test("of two snippets with one key the first is used, and the other is listed", () => {
  const file = (text) => `# key: k\n# --\n${text}`
  const { snippets, problems } = collectSnippets([
    { path: "a", content: file("first") },
    { path: "b", content: file("second") },
  ])
  assert.equal(snippets.get("k").text, "first")
  assert.deepEqual(problems, ["b: its key, k, is already taken"])
})
