# Stream Decks

- `onEncoder` says which way a dial turned, but not how far: the deck reports a number of steps, and only its sign is passed on *(source)*.
- A deck that is already plugged in when the config loads can be had at once from `hs.streamdeck.all()`.
- A canvas that was never shown can still be drawn with `imageFromCanvas()`, and the image given to `setScreenImage` or `setButtonImage`. On a Retina screen the image has twice the canvas's pixels, and it is resized to fit.
