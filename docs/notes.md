# Notes on other software

How other software behaves where it meets a Hammerspoon 2 config. `hs2/` covers Hammerspoon 2 itself.

## Chrome

- Setting a tab's address by AppleScript, as in `set URL of active tab`, brings Chrome forward. Navigating the tab with `execute active tab javascript` doesn't. Making a tab with its address already set should bring Chrome forward too: it runs the same code in Chrome's source, but has not been tried.
- In AppleScript, `set newTab to make new tab` gives a reference to that tab, which holds whichever tab is active later.
- An address handed to Chrome while it isn't running can open in a window of its own, beside the empty window that Chrome starts with. Chrome's source has it replace the empty tab when that window is already there, so start Chrome, wait for its window, and then hand over the address.

## SurfingKeys

- Its key bindings respond to text typed by `hs.eventtap.keyStrokes`, so a mapping such as `!rUp` can be triggered from Hammerspoon 2.

## Karabiner

- A Hyper chord that Karabiner sends reaches a hotkey bound with `["cmd", "alt", "shift", "ctrl"]`.

## HazeOver

- It can dim everything behind the active window to full black. A black screen is then not necessarily covered by a canvas; a list of the windows over that screen tells the two apart.

## Lunar

- **Its command-line tool, `/usr/local/bin/lunar`, is a shell script that starts the real program.** Signalling only the script leaves the program running, so stop the process group, as `terminateProcessGroup()` does in Hammerspoon 2.
- **Its commands mix up their answers when they overlap.** With several `lunar displays --json` running at once, some print a piece of another's output and miss a piece of their own, so the JSON doesn't parse. This happens in a plain shell too. Run them one at a time. A `lunar listen` does no harm once it has printed its first line. While it is starting, a command run beside it can be given the listener's opening lines in place of its own answer, so wait for that line.
- `lunar displays --json` prints an object with a screen's serial for each key, not an array.
- `lunar listen` scales what it prints to each screen's own range: a contrast of 80 on a screen whose highest is 80 comes out as 1.0. `lunar displays` gives the value itself. When it starts, it prints every current value.

## BetterTouchTool

Seen with BetterTouchTool 6.1239, through AppleScript.

- **`import_preset` replaces the preset of the same name whole**, without asking: triggers that the new one lacks are gone. A preset imported for the first time is enabled, and does not become the master preset. Whether one that was the master or was switched off stays so is unknown.
- It returns `missing value`, and no sign of whether it worked. Export the preset to find out.
- Triggers keep the `BTTUUID` that they are given. The preset itself gets a new ID with each import, and exports show another.
- A preset needs few fields: its name, and for each trigger its class, type and actions. Labels, order and times are filled in.
- **`BTTEnabled` is not whether a trigger is on**, though the documentation says so. `BTTEnabled2` is. On a trigger of a Siri Remote, `BTTEnabled` is the checkbox "Show HUD overlay with icon when triggered", and it is on unless set to 0. An export leaves either out when it is 1.
- **`import_preset` drops a `BTTEnabled` of 0**, even from BetterTouchTool's own export, so an imported trigger shows its icon. `update_trigger` with `{"BTTEnabled": 0}` after the import turns it off, and the trigger stays on.
- **`import_preset` can hang when the preset it replaces holds a trigger that is switched off.** The call timed out after two minutes, and the trigger was still off, though the other commands answered meanwhile. `update_trigger` with `{"BTTEnabled2": 1}`, and the trigger's class and type, switches it on. With every trigger on, importing a preset with one action changed took under 4 seconds. Whether an import hangs for other reasons too is unknown.
- Each import leaves a folder for the preset in `~/Library/Application Support/BetterTouchTool/PresetBundles`, and those of the presets it replaced stay.
- The window can show the trigger of a mouse as on after a script has turned it off with `BTTEnabled2`, even once BetterTouchTool has restarted, though it no longer fires. Triggers of a remote and of events of the Mac are dimmed. Why is unknown.
- `update_trigger` with `{"BTTEnabled2": 0}` turns a trigger off. **Give `BTTTriggerClass` and `BTTTriggerType` with it.** Without them, one for `macOS Did Display Notification` became a floating menu, and stayed on. An update that gives them turns it back.
- **`export_preset` can answer a few milliseconds before the file is there.**
- For a name that it doesn't have, `export_preset` still writes a file, with an empty `BTTPresetContent` and `BTTPresetSnapAreas`, and no `BTTPresetName`. The export of a preset that it has gives the name.
- `get_triggers` can leave triggers out without a word, such as those of a Siri Remote. `get_trigger` with the ID finds them, and `export_preset` has them all.
- No command deletes a preset.
- **Its action "Post Distributed Notification" (136) is the fastest way from it to Hammerspoon 2.** From starting the action to the callback, the median was 4 milliseconds. A background command (137) that runs `hs2` took 36, one that runs `open -g` on a `hammerspoon2://` address 109, and the action "Open URL" (59) on that address 154.
- `BTTActionUserInfo` reaches the listener as the notification's `userInfo` when it is an object written as JSON. Other text leaves `userInfo` empty.
- `BTTTriggerConditionsData` is an `NSPredicate` archived with `NSKeyedArchiver`, in base64. `BTTTriggerConditionsFormatReadOnly` beside it is the same condition as text, which `NSPredicate` can parse.

## iTerm2

Seen with iTerm2 3.7.11.

- **It keeps a status for each session: `working`, `waiting`, `done`, `error`, `idle` or `background`.** The last is for a turn that is over while agents or commands it started still run. [iTerm's documentation](https://iterm2.com/documentation-session-status.html) gives each a color. With its Claude Code integration installed, Claude Code's hooks report it by running `it2 handle-agent-hook`. A session that has had no agent in it has an empty status.
- **The status outlives the agent.** After Claude Code exits to the shell, the session can stay `idle`, even with the `SessionEnd` hook installed. `session.jobName` tells the two apart: it is `claude` while Claude Code runs, also while it runs a command, and the shell's name, such as `zsh`, after.
- `it2`, in the app bundle at `Contents/Resources/utilities/it2`, reads it. `it2 session list --json --format '\(session.status)'` prints every session with its `id`, `tab_id` and `window_id`, and the status as `formatted`.
- `--format` takes several variables in one string, as in `'\(session.status)|\(session.path)'`. `session.path` is the session's working directory, and it is given with tmux in control mode too.
- **`it2` works when Hammerspoon 2 starts it with `hs.task`.** The first call took about 3 seconds, and those after it about 50 milliseconds. Whether the wait comes once, or each time either app starts, is unknown.
- `it2 session focus` with a session's `id` switches iTerm to that session's tab, and puts its window in front of iTerm's others. **It does not bring iTerm forward** when another app is in front. Neither does `it2 app activate`, though it prints "iTerm2 activated". `hs.application.launchOrFocus` after it does, and the session's window is then the one in front.
- `it2 app get-focus` names iTerm's window only while iTerm is in front. With tmux in control mode, its "Current session" line stays on one session whichever tab is shown; the "Current tab" line follows the tab.
- `it2 session get-var id` prints the ID of the session in front, in quotes, in about 40 milliseconds. **Run in a shell inside iTerm, it can print that shell's own session instead**, which the environment names.
- `it2 monitor variable status` follows the active session, and prints its value at once, as `Current value: "working"`. With `--session all` it prints nothing at the start, and then a change in any session as `Changed to: "waiting"`, without saying which session.
- **`it2 monitor variable` exits by itself after 30 seconds without a change**, with "Socket recv failed: Resource temporarily unavailable". One that has printed a change exits the same way, so it can miss the next.
- With tmux in iTerm's control mode, started by `tmux -CC`, each tmux window is a tab of iTerm's own. A session's `tty` variable is then empty, and `session.tmuxWindowPane` holds the number of its tmux pane.

## zsh

- Its `echo` turns a `\n` inside JavaScript into a real line break, which splits the statement when piped to `hs2`. `printf '%s\n'` passes it through.

## macOS gamma tables

- `CGSetDisplayTransferByTable` takes effect on external screens on an M1-series Mac under macOS 27, an HDR OLED monitor included. On M5 Pro, M5 Max and M5 Neo Macs under macOS 26 and later it reports success and changes nothing ([Apple forum thread](https://developer.apple.com/forums/thread/819331)).
- A table lasts only as long as the process that set it: macOS gives the screens back their own tables when it exits.

## 1Password's `op`

- Started by Hammerspoon 2 with `hs.task`, `op vault list` and `op item create` fail with "You are not currently signed in" and no prompt, though `op account list` works. The same commands run from a shell get 1Password's prompt.
