# Backlog

The port goes piece by piece: small, well-defined pieces first, each one built in Hammerspoon 2, tried, and then switched off in Hammerspoon 1. Some of the old config stays behind. `CLAUDE.md` says how an item is worked.

##

## Web links

A web link clicked in any app opens in a new tab of Chrome's front window, and Chrome stays behind the app in front. Hammerspoon 2 becomes the default browser each time it loads, and hands each link to the AppleScript that Hammerspoon 1 used. `src/links.ts` does it, with the script in `src/apps/chrome.ts`. As in Hammerspoon 1, a link is lost while Chrome is closed or has no window.

- [x] **Take the link handler out of Hammerspoon 1**, which claims `http` again each time it loads.
- [x] **Reload Hammerspoon 2, and let it become the default browser.** macOS may ask to confirm it, and whether Hammerspoon 2 may control Chrome.
- [x] **Try it**, with links from several apps: Chrome stays behind, and the page has the focus in its tab.
- [ ] **Make Hammerspoon 2 the default app for HTML files**, in Finder's Get Info. `hs.onOpenFile` receives them, and they open in a background tab too.
- [ ] **Try a local HTML file**: Chrome stays behind, also for a name with a space in it.
- [ ] **Review the structure with the user.**
