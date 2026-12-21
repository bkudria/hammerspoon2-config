# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## Console and Reload in the System menu

Hammerspoon 2's System menu, on Hyper `S`, gains two keys. `C` opens its console, or closes it when it is open. `R` reloads the config with `hs.reload`, which loads the last build that passed. Hammerspoon 1 keeps its own two keys on Hyper `A` while it runs, as they act on Hammerspoon 1.

- [x] **Decide what each key does.**
- [x] **Build `R`.**
- [x] **Check that Hammerspoon 2 can tell whether its console is open.** It can: the open console is among its own windows, titled "Console". `docs/hs2/console.md` has the details.
- [x] **Build `C`.** Closing the console leaves Hammerspoon 2 in front with no window. So when the console had the focus, the key then focuses the window behind it.
- [ ] **Try them.** `C` opens the console and `R` reloads the config: both tried. `C` now closes the console's window itself, as `hs.closeConsole` took the focus from the app in use. So closing is still to try:
  - With the console in focus, `C` closes it, and typing goes to the window behind, without a click.
  - With the console open and another app in use, `C` closes it, and the focus stays where it is.
- [ ] **Review the structure with the user.**

## Build and reload on save

A saved change takes effect only after `npm run reload`, which builds, reloads and waits for the config to load. `npm run watch` rebuilds on each save and doesn't reload. Hammerspoon 1 reloaded whenever a `.yue` file was saved, unless the file had a syntax error; `legacy-docs/loader.yue.md` has the details.

- [ ] **Decide how it works.**
  - What watches the files and runs the build: a script in Node, as `npm run watch` is, or Hammerspoon 2 itself, which has `hs.fs.createPathWatcher`.
  - What a failed build shows, when nobody is reading a terminal. A build that fails writes nothing, so a reload after one would load the last build that passed. A load that fails, or in which a key or a module fails, already opens the console and shows `!!!`.
  - Which files count: `config.ts` and `src/`, and whether `init.js` does too.
- [ ] **Build it.**
- [ ] **Try it**, with a good save, a save that fails type-checking, and a save that builds but fails to load.
- [ ] **Review the structure with the user.**

## Code review

The groups below follow the suggested order of work. Each item can be taken up separately.

### 1. Opening links in Chrome

- [ ] **Keep track of the tab each request creates.** In `src/apps/chrome.ts`, use that tab for waiting and navigation even if another tab becomes active. Keep the existing behavior when Chrome is closed or has no window.
- [ ] **Bound the wait for a new tab to load.** Report a timeout through the existing link error handler.
- [ ] **Send Tab only after opening a web link.** Have the script tell `openInBackground` whether it actually created and navigated a tab.
- [ ] **Test overlapping requests.** Open two links in quick succession and switch tabs during a load. Check that each link reaches its own tab and the existing tabs stay unchanged.
- [ ] **Share AppleScript error handling.** Extract the check of `success` and `raw` used by `src/apps/chrome.ts` and `src/mode.ts`. Preserve the script result for callers that need it.

### 2. Hyper keys and menus

- [ ] **Try the reverse key map in `src/hyper.ts`.** Check `hs.keycodes.names[event.keyCode]` with aliases such as the backtick and `grave`, and with different layouts. Replace the search if it preserves menu matching and lets bound Hyper keys through.
- [ ] **Keep the open menu and its overlay together.** Store the menu and its dismissal function in one nullable value. Keep the event tap reusable and stop it before dismissing the overlay.
- [ ] **Give Hyper actions a precise return type.** Allow `void`, `boolean` and promises of those results. Update `defaultAction` in `src/apps.ts` to match and keep reporting `false` as a failure.

### 3. Remote buttons and naming

- [ ] **Make button priority easy to read in `src/remote.ts`.** Check running apps first, then the front app's own action, then the default. An unlisted front app gets no default.
- [ ] **Rename `appWith` to `appForBundleID`** to name the lookup key.
- [ ] **Rename `secondPress` to `whenFrontmost`** to make clear that focus determines the action, regardless of any earlier press.
- [ ] **Rename `taker` to `runningApp`** if the variable remains after simplifying button dispatch.
- [ ] **Rename `takeDownName` to `dismissOverlay`** in the Hyper menu state.
- [ ] **Rename `Holding` to `ScreenUsage`** in `src/cloak.ts`.

### 4. Cloaking the OLED screen

- [ ] **Recheck eligibility when screens change.** Before rebuilding a cover in `followScreens`, check the focused window, pointer and mode. Leave the screen uncovered if it is now in use or media mode is on.
- [ ] **Make the cloak's response to each event explicit.** Clarify which events cover the screen, uncover it or restart the timer. Consider a pure decision function if it makes the callbacks easier to follow.
- [ ] **Test cloak transitions.** Cover timer expiry, focus and movement after events settle, entering media mode, manual uncovering, screen rearrangement and disconnection.

### 5. Tests, types, tooling and documentation

- [ ] **Remove the fixed app count from `test/apps.test.js`.** Keep checking which apps have an action while in front.
- [ ] **Allow remote buttons to share an action.** Remove the function uniqueness assertion in `test/remote.test.js`. Reeder's Back and Screen both send the same key.
- [ ] **Test window movement decisions.** Cover a maximized window, a smaller window, a window too large for the destination, a missing neighbor and no focused window.
- [ ] **Remove redundant compiler options.** Drop the six checks in `tsconfig.json` already enabled by `strict`.
- [ ] **Evaluate `noUncheckedIndexedAccess`.** Check the three lookups it flags in `src/hyper.ts` and handle missing values explicitly if enabling it.
- [ ] **Validate saved modes in `src/mode.ts`.** Check values read from `hs.userdefaults` and delivered to listeners. Test missing, unknown and valid values.
- [ ] **Consider retiring the unused bundler until a runtime dependency needs it.** Review `scripts/bundle.js`, its test, the npm command and the documentation together.
- [ ] **Document startup side effects in `README.md`.** Explain before the first reload that the config asks macOS to make Hammerspoon 2 the default browser.
- [ ] **Remove the empty heading near the top of `BACKLOG.md`.**

### 6. Application definitions

- [ ] **Consider exporting explicit app objects.** Try an object checked with `satisfies App` in each app file so TypeScript catches misspelled optional properties and helpers stay outside the registry. Keep `apps.chrome` and the other entries in `config.ts` as easy to use as they are now.
