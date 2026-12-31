# Specification

How the config behaves. `CLAUDE.md` says how the code is laid out.

The keys, the settings and the texts that apps are sent are data. They live in `config.ts` and `src/`, and are not repeated here. This document gives the rules around them.

## Loading and starting

- Hammerspoon 2 loads `init.js`, which starts IPC before anything that can fail and then loads the compiled config and starts it.
- If the compiled config fails to load, the console opens and `!!!` shows on screen. When the overlay itself can't be loaded, the console is the only sign.
- `config.ts` binds the keys and then starts the modules. A module that fails to start doesn't stop the others.
- A start with a problem, whether in a key or a module, logs each problem, opens the console and shows `!!!`. A start without one shows nothing.
- A module can go on starting in the background, as the clipboard history does. It counts as started once it is ready, and if it fails then, that is reported in the same way.
- SQLite and TweetNaCl, which only the clipboard history uses, are loaded when it starts. When one can't be loaded, that is a failed start of the clipboard history alone.
- The global `startupReport` says how far the start has come: which modules are still starting, that every module has started or failed to, with how many keys and modules failed, or that the compiled config failed to load. Until the config has got that far there is none. The errors themselves are only in the console.

## Keys

- Hyper is `cmd+alt+shift+ctrl`. Each entry has a description and holds an action or a menu.
- These are problems of a key: macOS holds it, it could not be bound, or it is inside a menu and is not a key at all.
- An app's key opens it or brings it forward. With the app already in front, the app's own action runs, if it has one.
- An action that throws, or that answers `false`, is logged as failed with its key and description.
- An arrow does what the app in front gives it, and nothing in an app that gives it no meaning.

### Menus

- A menu shows its name for as long as it is open. Its keys work without modifiers, and menus can be nested.
- Every key press closes the menu, except one that opens a menu inside it. A key the menu doesn't list closes it and does not reach the app.
- A Hyper key pressed while a menu is open closes the menu and does nothing else.
- A menu does not open while Secure Input is on, as its keys could not be caught.

## Modes

- The mode is normal or media. It is saved, and lasts across reloads. Until one is chosen there is none.
- Choosing a mode shows its name and sets how far HazeOver dims the windows behind the active one.
- Media mode keeps the OLED screen uncovered and the screens' color neutral.

## The clock

- The time shows on each full hour. An hour is shown once, and only within a minute of it: an hour that the Mac slept through is skipped.
- Times and dates, here, on the deck and in the clipboard history, are those of the Mac's time zone, and follow a change of it without a reload.

## Windows

- Moving a window to the neighboring screen keeps its size, except that a window that fills its screen fills the neighbor. With no screen on that side it stays.

## The cloak

The cloak is a black cover over one screen, the OLED, named by its `uuid`.

- The screen is in use when it holds the focused window or the pointer. A cover never goes up while it is in use or in media mode.
- Use is checked when the focus changes, a window moves or the screens change. Moving the pointer alone is not noticed.
- It fades to black 5 minutes after the last thing that restarted the wait: a check that found it in use, the choice of media mode, either of the cloak's keys, or a click on the cover.
- It is uncovered when a check finds it in use, when media mode is chosen, by its key, and by a click on the cover.
- A click on the cover also activates the window under the pointer, or with none there, the frontmost window on the OLED. With no window on the OLED it only uncovers.
- When the screens change, the cover follows the OLED to its new place, and goes when the OLED is disconnected.
- A cover that was up when the config last ran is put back at the start if the screen may be covered, and otherwise given up.

## The color temperature

- The curve gives a temperature at chosen elevations of the sun. Between two of them the temperature is interpolated in mireds, and beyond the first and last it stays level. It depends on the elevation alone, so mornings mirror evenings.
- The sun's elevation is computed on the Mac, from the location that Location Services gives. The last location is saved for a start that comes before a new one.
- With no location yet, the screens stay as they are, and this is logged as an error once.
- The temperature follows the curve every minute. A change of mode, waking and a first location that comes late fade to it over 5 seconds. A start applies it at once. Setting the clock back neither holds up a fade nor starts one over.

## Links

- Starting the module asks macOS to make Hammerspoon 2 the default browser.
- A web link opens in a new tab of Chrome's front window, without bringing Chrome forward. With Chrome closed or without a window, it opens in front.
- A file opened with Hammerspoon 2 opens in Chrome and brings it forward.
- An address comes from any app, so it can't end the string of the script that carries it.

## The clipboard history

### Recording

- Each text copied is recorded with the time and the app in front. Blank text is not.
- A copy that its app marks as concealed, transient or generated is not recorded. Neither is one that was replaced before it had been read, since the new one may be marked.
- Formatting, as HTML and RTF, is kept when the two together are at most 1,000,000 UTF-16 code units. Otherwise only the text is kept.
- A clip pasted from the history is recorded anew with its original app and formatting.
- A clip and its formatting are stored together or not at all. A copy that can't be stored is logged, and the next one is recorded as usual.

### Encryption

- The history has one key pair. The private key is in the keychain, which asks for the user's presence at each read, and nowhere else. A new history keeps its private key there before it records anything.
- Each run of the config makes a session key when it opens the history. It is sealed with the public key, so recording never needs the private key.
- Clips and formatting are encrypted with the session key. A session's places are numbered, no place is used twice, and the place makes the nonce.
- Without the private key the file tells how many clips there are, their sizes, how many records of formatting there are, and how they fall into sessions.
- A clip that can't be decrypted is counted and reported, and the rest are still read.

### Unlocking and pasting

- Opening the history reads the private key and decrypts every clip into memory. Formatting is decrypted only when it is asked for.
- The clips are forgotten when the history has gone unused for the minutes given in `config.ts`, and when the Mac locks, sleeps or changes user.
- Once those minutes have passed, a search finds nothing, and choosing a clip, typing or closing the chooser locks the history, even when the timer that locks it is late. Setting the clock back doesn't give the time back. Time spent asleep isn't counted, as sleep locks the history.
- After a paste only the clip's app and a reference to its formatting are kept, until the change to the clipboard has been handled.
- A lock also gives up an unlock that is waiting for the private key: a key that arrives later opens nothing.
- A lock cancels a paste that has not been sent yet. The chosen clip stays on the clipboard.
- A paste is skipped, and logged, when something else was copied after the clip was chosen.
- A search finds the clips that hold every word typed, ignoring case, the last recorded first and at most 50. Each text is listed once, as it was last recorded. The times shown can be out of order when the clock was set back.
- Return pastes a clip as plain text, and Shift-Return with its formatting.

## Snippets

- The snippets are the yasnippet files in one directory, read when the config starts. Hidden files and editors' backups are ignored.
- A file is left out, and logged, when it can't be read, its key is not one word, is already taken or starts with the key of another snippet, it has no text, it has fields or Lisp, or it takes more than 1,000 key presses and releases to expand.
- A snippet expands as soon as the word being typed equals its key. A space, a control key, an opening bracket or quote, a shortcut, a click and a change of app each start a new word.
- The key is deleted, the text is pasted, and the cursor goes to `$0`. Nothing expands in the apps that `config.ts` excepts.
- When something else is copied while the text is being put on the clipboard, that copy stays, the snippet doesn't expand, and its key is left as typed. This is logged.
- The clipboard is put back half a second later, or at once when the config reloads or Hammerspoon 2 quits, unless something else was copied by then. That holds for a snippet that could not be put on the clipboard too, as trying can clear it. Neither change is recorded in the clipboard history.

## The remote

- Another program passes on a button by posting the distributed notification `hammerspoon2-config.remote`, with the button's name as `button` in its information. A name that is not a button is logged as an error.
- A running app that takes a button whichever app is in front gets it first. After it comes the app in front, and then the button's default. The default applies only in apps that this config lists.

## BetterTouchTool

- When the config starts, BetterTouchTool is given a preset of the triggers listed here, in place of the one of that name. It is left alone when it already holds the same triggers. Otherwise what was changed in that preset by hand is lost. A trigger that was switched off is switched on again. Its other presets are never touched. The triggers are the buttons of the remote, the extra buttons and the settings of the mouse, and events of the Mac that are felt in the mouse. A press on the remote shows none of BetterTouchTool's icons on screen.
- The preset is read back. One that is missing a trigger, holds one differently, twice, for another app or switched off, or holds one too many is a failed start, which names each such trigger as the config does and says which of its fields differ. So is an export that hasn't come after 5 seconds. An export in a form that the config doesn't know is a failed start too, and never leads to an import. An earlier export that can't be removed is a failed start as well, as it could be taken for the new one. A file that can't be removed at the end is only logged.
- With BetterTouchTool not running, nothing is applied until the config next loads with it running, and that is logged. It is not launched.

## Sessions

- iTerm keeps a status for each session that runs a coding agent. Its list is read when the config starts and every 2 seconds after, but not while a reading is still under way. A session with no status is left out, and so is one with a shell in front, since its agent has exited. With iTerm not running there are none.
- A session takes the name of the folder of the repository that it runs in: the nearest folder above it that holds a `.git`. Outside a repository it takes the name of its own folder.
- The order of urgency is error, waiting, idle, done, background. A session with any other status, as one that is working has, has no place in it. Sessions with the same status keep iTerm's order.
- A session calls when its status comes to be waiting, done or error: when it was another in the last reading that succeeded, or the session wasn't in that reading. Nothing calls in the first reading.
- A reading that fails leaves the sessions as they were last read, and stale, until one succeeds. It is logged, and the failures after it are not, until a reading has succeeded.
- Stale sessions can be dismissed. There are then none until a reading succeeds.
- A jump to a session shows its tab in iTerm, and then brings iTerm forward.
- iTerm's key, with iTerm already in front, jumps to the session after the one in front: in the order of urgency, then those that are working, or have any other status with no place in that order, and then from the most urgent again. From a tab whose session isn't in the list it goes to the most urgent. With no other session it does nothing. Quick presses each go one session further.

## The deck

- Only a Stream Deck Plus is used. It can be connected and disconnected at any time.
- Layers are listed from the highest down, each with an optional condition. A condition can ask about the app in front, the mode, the sessions, and the deck's own state: whether it is touched, which dial is turning, whether it is quiet, whether it is dark, whether it is in a blink or a slow blink, and whether it is nudged.
- The first active layer that lists a button or dial answers for it. A layer can also cover the buttons or the dials: those it doesn't list then answer to nothing, whatever the layers below list.
- A layer lists its buttons, or gives a function that works them out from the state. They are worked out again at each change of the state.
- A button shows its label, or its tile: a picture of its own, drawn from the same state.
- A layer can give the backlight, and the picture of the whole strip. The first active layer that gives one decides it. With no layer giving a backlight it is full, and with none giving a strip, the strip shows the level above each dial: its icon, or its label where it has none, over a bar, with the number. A muted level is gray, and the speaker is crossed out.
- The deck is touched while a control is held, and for 30 seconds after the last touch. A dial with a level is turning for a second after it was last turned.
- The deck is quiet from 10 seconds after the last touch, and before the first touch since the config loaded or the deck was connected. A touch ends it, and acts as it would at any other time.
- The deck is dark while the screens are asleep or the Mac is locked.
- A session blinks for a minute after it comes to be waiting or done, or is first read as such. Each has its own minute, which a reading that fails doesn't start over. While any session blinks, the deck is in a blink for 0.4 seconds and out of it for 0.4, starting out of it. The slow blink goes along with it, at 0.8 seconds each.
- The deck is nudged for 5 seconds after a session calls. A nudge is not a touch: a quiet deck stays quiet under it.
- Setting the clock back brings back nothing that has ended: no touch, turn, blink or nudge.
- A control that is held keeps the answer it was pressed with, even if the layers change before it is released.
- A dial turns its level by 5, from 0 to 100. Turning a muted volume up unmutes it.
- As the layers are listed, the backlight is full while the deck is touched, which outlasts the start of quiet by 20 seconds. After that it follows the screens' brightness and contrast, from 4 to 44. While a dial is turning, its meter fills the strip, with the icon, the label, and the number or "Muted". While the deck is quiet, the strip shows only the clock: the time by a 12-hour clock with no leading zero and a small "am" or "pm", and the weekday, day, month and year, on one line of text near the top of the strip. While it is nudged, the backlight is full whenever the fill of the first blinking session is drawn, and with no session blinking, for as long as one has an error. The strip stays as it is, so a quiet deck still shows the clock, and stale sessions light nothing. While it is dark, the backlight is off, the strip is blank and the buttons answer to nothing; the dials still turn their levels.
- Each session in the order of urgency has a button, from button 1 on, for the eight most urgent. The button shows the name of the session's folder at its top, and the rest of the button below the name is filled with the color of its status: orange for error, blue for waiting, gray for idle, aqua for done and purple for background. In the middle of the fill is the icon of the status, in the color of the button's background: a cross for error, a question mark for waiting, a light bulb for idle, an hourglass for background and a check mark for done. The icon is three quarters as tall as the fill, and 60 at most. A session whose folder is not known shows its own name. Pressing the button jumps to the session.
- A name that is too long for a line breaks after the last hyphen, underscore, dot or space that the line has room for, and where the line is full when it has none. A name has three lines at most, and one that is cut ends in an ellipsis. No break or cut falls inside a character, such as an emoji.
- The colors are Gruvbox's. Of the two that a style has of each color, a status takes the brighter: the bright one in the dark style, and the neutral one in the light. The gray is the same in both. Waiting and background have the colors that iTerm gives them, and idle that of iTerm's text for it.
- In a blink, the fill of a session that is waiting is not drawn, and in a slow blink that of a session that is done. Its icon is then in the color of the fill, on the button's background, so the icon is always there. The name stays. Once its minute is over, the session keeps its fill and icon, and is steady. No other status blinks.
- Stale sessions keep their buttons, with the fill and the name in one gray and no icon, and don't blink. Pressing any of them dismisses them all.

### Levels

- The device owns the value, so a change made elsewhere shows on the deck too. While a turn is on its way, the level shows what was asked for.
- A change made elsewhere during a read or a write is read once that is done.
- One write is made at a time. Turns made during it are written together after it, even if it fails.
- A level that can't be read is unknown until it can be, and the failure is logged once.
- Brightness and contrast are set to one value on every screen through Lunar, and read as the average of the screens. One reading serves both when both are due.
- Lunar is listened to for changes. No other command is sent to it until the listener has printed its first line. A listener that prints none within 5 seconds is stopped, and one that has exited is started again 10 seconds later. A brightness or contrast that could not be read is read again after 10 seconds, unless a change has led to a reading by then.
