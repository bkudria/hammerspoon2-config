// The change count that a write leaves behind, given the count just before it: every write counts as one change.
// With any other count, another app changed the clipboard too.
export const countAfterWrite = (before: number): number => before + 1
