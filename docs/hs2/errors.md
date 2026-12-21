# When something fails

Checked against Hammerspoon 2.0.0-rc.1.

## A config that fails to load

- Hammerspoon 2 shows nothing on screen: no alert, no notification, and the console window stays closed. The only signs are three errors in the console: "JavaScript Exception: Error: …" with the message, "Stack trace: …", and "User config failed to load".
- Loading stops at the exception, so the rest of the config doesn't run. With keys bound in the config, that means dead keys and no hint why.
- So `init.js` catches a failure of the compiled config, opens the console, shows `!!!` and throws the error again. Hammerspoon 2 then logs it as before, with the stack trace of where it was first thrown.
- The runtime keeps running after a failed load. The `!!!` is drawn in the catch, by the compiled overlay, and it showed and came down two seconds later on its timer. Tried on 21 December 2026 with a throw at the top of the compiled config.
- With `out/` missing, as after `npm run clean`, `init.js` fails with "Cannot find module './out/config.js'". TypeScript refuses to compile an import of a file that doesn't exist, so a missing build is the one way a missing module reaches Hammerspoon 2. The overlay is missing then too, so `init.js` shows no `!!!`, and the error logged is still the first one: tried the same day.

## A config that loads with something broken

- A load that runs to its end counts as complete for Hammerspoon 2, whatever was logged on the way: a key that `hs.hotkey.bind` refused and a module whose start threw and was caught both leave "User config complete" in the console.
- So the config reports these itself. `reportStartup` in `src/modules.ts` logs each as an error, opens the console and shows `!!!`, and `npm run reload` exits with status 3 when a load that completed logged an error; see `console.md` for the levels.

## Reading a stack trace

- The positions are in the compiled files, such as `out/config.js:4:16`, and not in the TypeScript sources, although source maps are built.
- For a required file the line is one more than the line in that file: a `throw` on line 3 of `out/config.js` is reported at line 4. For `init.js` itself the line is exact.

## A callback that fails

- An exception thrown in a timer's callback is logged like a failed load's, as "JavaScript Exception: Error: …" and "Stack trace: …", and nothing shows on screen. The config keeps running, and later callbacks still fire.
- A hotkey's callback has not been checked.
- The documentation says that a rejected promise nobody handles is logged the same way. This has not been checked either.
