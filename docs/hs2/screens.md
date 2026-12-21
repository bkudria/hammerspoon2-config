# Screens

Checked against Hammerspoon 2.0.0-rc.1, on three screens side by side, from readings that the config logged while the user unplugged and reconnected one of them on 21 December 2026.

- Unplugging a screen fires the `change` event of `hs.screen` twice, 1 millisecond apart one time and 260 the other. Reconnecting it fired it twice too, 430 milliseconds apart. So a listener has to stand being called again.
- After unplugging, everything is already up to date at the first event: `hs.screen.all()` leaves the screen out, and `hs.mouse.getCurrentScreen()` and the focused window's `screen` gave the same answers then as in readings up to 5 seconds later. A listener needs no delay to read them.
- After reconnecting, the pointer's screen can be wrong for a moment. At the second event `hs.mouse.getCurrentScreen()` gave a different screen from the readings 430 milliseconds before and 90 after.
- A screen's `name` is no identifier. Two screens of the same model are told apart by a number, as in `DELL U2718Q (1)`, and the one left when the other is unplugged loses its number. `uuid` is what `src/cloak.ts` goes by.

## The cloak

`cloakResponse` in `src/cloak.ts` checks whether the covered screen is in use before it covers it again. Tried in the same session, with the screen covered and another one unplugged:

- With the pointer on the covered screen and the focus elsewhere, the cover lifted at the first event.
- With the pointer and the focus elsewhere, the screen stayed covered.

Choosing media mode uncovers the screen, yet it stays black while the focus is on another one: HazeOver then dims everything behind the active window fully. So a black screen doesn't mean that the cloak is on; the console, or a list of the windows over the screen, tells the two apart. Seen on 21 December 2026 in a log of those windows, which also showed the cover gone within a second when media mode was chosen in the middle of its fade to black.
