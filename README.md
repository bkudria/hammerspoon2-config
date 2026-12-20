# hammerspoon2-config

A [Hammerspoon 2](https://www.hammerspoon.org/2/) configuration, written in TypeScript.

It is at an early stage. It is being rewritten from a Hammerspoon 1 config, and so far it only shows an alert on load.

## Setup

Hammerspoon 2 loads `init.js` from its config directory, typically `~/.config/Hammerspoon2/`. Clone this repo there, or symlink it, then build:

```sh
npm install
npm run build
```

The build compiles the TypeScript into `out/`, which `init.js` loads. Reload Hammerspoon 2 to pick up a new build.

`hammerspoon.d.ts` is a symlink to the type definitions inside `/Applications/Hammerspoon 2.app`, so the app has to be installed there.
