"use strict"

const SCORE = "score"

function functionsOver(limits, functions) {
  const over = {}
  for (const measured of functions) {
    const sizes = Object.entries(limits)
      .filter(([dimension, limit]) => measured[dimension] > limit)
      .map(([dimension]) => [dimension, measured[dimension]])
    if (sizes.length === 0) continue

    const name = `${measured.path} ${measured.name}`
    let key = name
    for (let nth = 2; key in over; nth++) key = `${name} #${nth}`
    over[key] = Object.fromEntries(sizes)
  }
  return over
}

function values({ limits, score, ignoreComments, functions }) {
  return new Map([
    [SCORE, score],
    ...Object.entries(limits).map(([dimension, limit]) => [`limit on ${dimension}`, limit]),
    ["ignore comments", ignoreComments],
    ...Object.entries(functions).flatMap(([name, sizes]) =>
      Object.entries(sizes).map(([dimension, size]) => [`${name} ${dimension}`, size]),
    ),
  ])
}

// A function that is not in the record is within the limits, which is better than any size in it
function isWorse(what, from, to) {
  if (what === SCORE) return to < from
  return (to ?? -Infinity) > (from ?? -Infinity)
}

function changes(before, after) {
  const was = values(before)
  const is = values(after)
  return [...new Set([...was.keys(), ...is.keys()])].map((what) => ({
    what,
    from: was.get(what) ?? null,
    to: is.get(what) ?? null,
  }))
}

const looser = (before, after) => changes(before, after).filter(({ what, from, to }) => isWorse(what, from, to))
const tighter = (before, after) => changes(before, after).filter(({ what, from, to }) => isWorse(what, to, from))

function tightened(record, now) {
  const functions = {}
  for (const [name, sizes] of Object.entries(record.functions)) {
    const kept = Object.entries(sizes)
      .filter(([dimension]) => now.functions[name]?.[dimension] !== undefined)
      .map(([dimension, size]) => [dimension, Math.min(size, now.functions[name][dimension])])
    if (kept.length > 0) functions[name] = Object.fromEntries(kept)
  }
  return {
    ...record,
    score: Math.max(record.score, now.score),
    ignoreComments: Math.min(record.ignoreComments, now.ignoreComments),
    functions,
  }
}

// The loosenings since an earlier record that no entry added since then accounts for
function unexplained(earlier, record) {
  const explained = record.loosened.slice(earlier.loosened.length).flatMap((entry) => entry.changes)
  return looser(earlier, record).filter(
    ({ what, to }) => !explained.some((change) => change.what === what && !isWorse(what, change.to, to)),
  )
}

module.exports = { functionsOver, looser, tighter, tightened, unexplained }
