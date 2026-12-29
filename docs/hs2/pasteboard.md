# The pasteboard

- **A write that returns `false` can still have emptied the pasteboard.** `writeObjects()` and `writeItems()` clear it once their argument has been checked, and only then write. When macOS refuses that write, the old contents are gone and `changeCount` has gone up. When the argument is what was wrong, the pasteboard is untouched. Compare `changeCount` from before and after to tell the two apart. _(source)_
