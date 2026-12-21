# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## Web links

A web link clicked in any app opens in Chrome without bringing Chrome to the front. Hammerspoon 2 becomes the default handler for `http` and `https`, and hands each link to `open -g`. A link clicked while Chrome is closed, or has no window, opens too, where Hammerspoon 1 loses it.

- [ ] **Try `open -g` with Chrome from the shell**, before anything is built on it: with a window open, with none, and with Chrome closed. Chrome should stay behind each time.
- [ ] **Open links from Hammerspoon 2**, through `hs.urlevent.httpCallback`.
- [ ] **Make Hammerspoon 2 the default handler, and take the link handler out of Hammerspoon 1**, which claims `http` again each time it loads.
- [ ] **Try it**, with links from several apps.
- [ ] **Review the structure with the user.**
