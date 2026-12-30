# hammerspoon2-config

A [Hammerspoon 2](https://www.hammerspoon.org/2/) configuration, written in TypeScript.

Hyper keys, `cmd+alt+shift+ctrl` and one more, open apps, move windows, and turn the arrows into whatever suits the app in front. A Hyper key can also open a menu, whose keys work without Hyper.

In the background, the config:

- warms the screens' color as the sun goes down, and cools it as the sun comes up;
- fades an OLED screen to black while it is not in use, to spare it from burn-in;
- opens web links in Chrome without bringing it forward;
- records the text you copy, encrypted, for a searchable history that Touch ID opens;
- replaces short keys with longer text as you type, from yasnippet files;
- shows the time on the hour;
- gives a remote's buttons a meaning in each app;
- gives the dials of a Stream Deck Plus the brightness and contrast of the screens and the volume, and shows them on its strip. Left alone for 10 seconds, it shows only the time and date there. After 30 the deck dims, and it goes dark while the screens sleep or the Mac is locked. Each Claude Code session in iTerm that is not working has a button, the most urgent first, with the name of its project over a fill in the color of its status, which holds an icon for the status. A press jumps to the session. The fill blinks for a minute when the session comes to wait for an answer or has finished, and the deck lights up for a moment when that happens.

`config.ts` lists every key with a description of what it does, and starts the modules. `BACKLOG.md` says what comes next.

## Installation

Hammerspoon 2 loads `init.js` from its config directory, typically `~/.config/Hammerspoon2/`. Clone this repo there, or symlink it, then build with Node 26 or later:

```sh
npm install
npm run build
```

The build compiles the TypeScript into `out/`, which `init.js` loads.

Before the first reload, know that each time the config loads, it asks macOS to make Hammerspoon 2 the default browser, so that it can open web links in Chrome behind the app in front. To prevent that, remove `links: startLinks` from `config.ts`, and its import, before building.

Reload Hammerspoon 2 to pick up a new build.

`hammerspoon.d.ts` is a symlink to the type definitions inside `/Applications/Hammerspoon 2.app`, so the app has to be installed there.

### Permissions and settings

- **Accessibility**, for Hammerspoon 2: moving windows, sending keystrokes and the keys of a menu need it.
- **Location Services**, for Hammerspoon 2: the color temperature follows the sun where the Mac is. Until there is a first location the screens stay as they are, and the config logs an error as it loads, which `npm run reload` reports.
- **Automation**, which macOS asks about at first use: Hammerspoon 2 controls Chrome to open links, HazeOver to change modes, and BetterTouchTool to give it a preset. Without the last, the config reports a failed start.
- **Allow JavaScript from Apple Events**, in Chrome's View > Developer menu: opening links behind the app in front needs it.

### Privacy

The config itself sends nothing over the network, and collects no telemetry. Links that you open go to Chrome, and clips and snippets go to the app that they are pasted in.

What it keeps stays on the Mac: the clipboard history, described below, and in Hammerspoon 2's settings the mode, whether the OLED screen was covered, and the last location, for the color temperature. The clipboard history is kept until you delete its file.

### The clipboard history

Text that you copy is recorded from the first load on, in `~/Library/Application Support/hammerspoon2-config/clips.sqlite`. Copies that their app marks as secret, temporary or generated, as password managers do, are left out. Formatting is kept with the text, up to about a million characters of HTML and RTF: Return pastes a clip as plain text, and Shift-Return with its formatting. To record nothing, remove three lines from `config.ts`: the one that starts with `clipboard:`, the key `v`, and the import from `./src/clipboard/clipboard`. Then run `npm run build`, and reload the config if it is already running. An unused import fails the build, and a failed build leaves the last one in place, still recording.

The text is encrypted with a key that only a private key in the keychain can unlock, and macOS asks for Touch ID, an Apple Watch or your password each time that key is read. After that the history stays unlocked until it has gone unused for the minutes set in `config.ts`, or the Mac locks, sleeps or changes user. The file shows how many clips there are and how large they are, but not what they say. This protects the file and its backups. It does not protect a history left unlocked, or against a program running as you that changes this config or runs code in Hammerspoon 2.

**The private key exists only in the keychain of the Mac that made it, and without it the history can't be read.** Back it up by hand, somewhere as safe as your passwords. It is under the service `hammerspoon2-config.clipboard`, and its account is the history's public key, in hex:

```sh
sqlite3 ~/Library/Application\ Support/hammerspoon2-config/clips.sqlite 'select lower(hex(public_key)) from vault'
```

`hs.keychain.get(service, account)` reads it, and `hs.keychain.set(service, account, key, { requireUserPresence: true })` puts it back.

### The snippets

A snippet's text replaces its key as soon as the key is typed as a word of its own, in every app but Emacs, where yasnippet does the same. A key should therefore not be the start of a real word, and a snippet whose key starts with the key of another is left out. The text is pasted, and the clipboard is put back half a second later.

The snippets are [yasnippet](https://github.com/joaotavora/yasnippet) files, in the directory given in `config.ts`, and are read when the config loads. `$0` places the cursor. A snippet with fields or Lisp needs Emacs, and is left out. The console lists the keys in use and what was left out.

### What to make your own

This config is made for one person's Mac. To use it on another, look at these:

- The OLED screen is named by its `uuid`, in the call to `startCloaking` in `config.ts`. `hs.screen.all()` in the console gives the `uuid` of each of your screens. With that screen not connected, nothing is cloaked.
- The color temperature's curve is in `config.ts` too, and so is the directory of snippets.
- Normal and media mode set how much [HazeOver](https://hazeover.com) dims the windows behind the active one.
- Something else has to send Hyper as one key, such as Karabiner-Elements. The config only listens for the chord.
- The mouse in `config.ts` is a Logitech MX Master 4, by the name that BetterTouchTool gives it. Its buttons, settings and haptics are listed there.
- [BetterTouchTool](https://folivora.ai) passes on the buttons of a Siri Remote, by posting the distributed notification `hammerspoon2-config.remote` with the button's name. When the config loads and BetterTouchTool's preset "Hammerspoon" differs from the triggers in `config.ts`, it replaces the preset with them. To leave BetterTouchTool alone, remove the line that starts with `bettertouchtool:` from `config.ts`, and its imports.
- The buttons for Chrome in `src/apps/chrome.ts` type commands of the SurfingKeys extension, some of them custom mappings that are not in this repo.
- The buttons for Zoom in `src/apps/zoom.ts` need the same shortcuts to be set as global in Zoom's settings.
- The deck's layers are in `config.ts`, from the highest down: the first active layer that lists a button or dial answers for it, and the first that gives a backlight or a picture for the strip decides that. Brightness and contrast are set with [Lunar](https://lunar.fyi), whose command-line tool has to be at `/usr/local/bin/lunar`. Elgato's own app can't run at the same time. The deck's text is in [Iosevka](https://typeof.net/Iosevka/), apart from the clock, which is in Hoefler Text, and its colors are [gruvbox](https://github.com/morhetz/gruvbox)'s, light or dark as macOS is.
- The sessions are those that [iTerm](https://iterm2.com) keeps a status for, which takes its [Claude Code integration](https://iterm2.com/claude-code-integration.html). With iTerm not running, there are none.

### Command-line tools

`npm run reload` and `npm run logs-tail` use `hs2`, Hammerspoon 2's command-line tool. Run `hs.ipc.installBinary()` in the Hammerspoon 2 console to install it. `npm run logs-tail` also needs `jq`.

## Usage

Hold Hyper and press a key listed in `config.ts`. After a change, run `npm run reload`.

| Command                 | What it does                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run build`         | Compiles the TypeScript into `out/`. A build that fails type-checking writes nothing.                |
| `npm run reload`        | Builds, reloads Hammerspoon 2, and reports a config that failed to load, or that loaded with errors. |
| `npm test`              | Builds, then runs the tests.                                                                         |
| `npm run test:coverage` | Runs the tests, and fails when they cover too little.                                                |
| `npm run quality`       | Builds, and fails on unused code, a function that is too complex, or a lower health score.           |
| `npm run lint`          | Lints with oxlint.                                                                                   |
| `npm run format`        | Formats everything with oxfmt.                                                                       |
| `npm run watch`         | Recompiles on save.                                                                                  |
| `npm run logs-tail`     | Prints the history of Hammerspoon 2's console, one JSON object to a line.                            |
| `npm run clean`         | Removes `out/`.                                                                                      |

## Layout

- `init.js` is what Hammerspoon 2 loads. It is plain JavaScript: it starts IPC, loads the compiled config and starts it, and opens the console if that fails.
- `config.ts` lists every Hyper key with its action, and starts the modules with their settings.
- `src/` holds the modules.
- `test/` holds the tests. They cover the logic that needs no Mac, and run in Node against the compiled output.
- `scripts/` holds the tooling that runs in Node.
- `GOALS.md` says why the config exists, and `SPEC.md` how it behaves.
- `docs/hs2/` records what Hammerspoon 2's documentation doesn't say, or says unclearly or wrongly.
- `docs/notes.md` records how other software behaves where it meets this config.

## Security

[SECURITY.md](SECURITY.md) says how to report a flaw.

## License

[MIT](LICENSE)
