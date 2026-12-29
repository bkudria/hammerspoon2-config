# Stream Decks

- `onEncoder` says which way a dial turned, but not how far: the deck reports a number of steps, and only its sign is passed on _(source)_.
- A deck that is already plugged in when the config loads can be had at once from `hs.streamdeck.all()`.
- A canvas that was never shown can still be drawn with `imageFromCanvas()`, and the image given to `setScreenImage` or `setButtonImage`. On a Retina screen the image has twice the canvas's pixels, and it is resized to fit.
- There is no way to draw across the whole strip at once _(source)_. Give each dial its own quarter: draw the same elements on a canvas of one dial's size, moved left by 200 for each dial to its left.
- Drawing an image takes about 1 millisecond, and sending one to a button of a Stream Deck Plus about 1.5.
- A Stream Deck Plus can be read at a brightness of 4. At 3 its strip could not be read; whether that lights the panel at all is unknown.
- At a brightness of 0, a Stream Deck Plus that shows black images is fully dark. Whether a bright image shows through at 0 is unknown.
- **A deck keeps reporting while the Mac is locked.** Turns of a dial and touches of the strip still reach their callbacks, and what a callback does still takes effect: one that sets the volume changed it. A config that should do nothing then has to follow `screensDidLock` and `screensDidUnlock` of `hs.power` itself. Buttons were not tried.
