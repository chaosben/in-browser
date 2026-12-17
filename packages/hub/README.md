# Hub

An always-on device for the device sync of [in-browser](https://in-browser.org): a small Node process for a computer
or home server that joins the user's devices like a browser and keeps the files in an ordinary folder on disk.

**Installing and using it:** see the guide on the site, https://in-browser.org/help/hub (install, pairing,
commands, the hub as meeting point, updates and security). Its texts live in `src/lib/i18n/help.*.ts` of the app (`hub`) –
keep them in step with the commands and behaviour here.

## Development

The package is consumed as source like the others, but Node can't run it that way: `npm run build` bundles it
(`scripts/build.ts`) into `build/hub/`, which the site serves under `/hub/`.

- `src/peer.ts`: the sync process: `Device` from `@in-browser/files` with a folder (`tree.ts`), JSON state
  (`store.ts`) and the meeting point's network of `@in-browser/files` over Node's own WebSocket – it reaches the
  other devices like a browser does (the site, or `IN_BROWSER_ORIGIN`), no native modules, nothing listening –
  unless it is the meeting point itself:
- `src/web.ts`: the web server of an instance set up with `listen` (`node:http`/`https` and `ws`): `/meet/<room>`
  is the meeting point of `@in-browser/meet`, locked to rooms its devices opened and to friends' access keys,
  `/w/<four words>` leads a guest into Files, `/` says what answers. Every service has a first path part of its own.
- `src/jobs.ts`, `src/net.ts`: jobs of `@in-browser/jobs` (today: feeds and weather of the Start Page) – job files in the synced
  tree and live asks of the user's devices, fetched over https with a lookup that refuses non-public addresses.
  `IN_BROWSER_JOBS_LOCAL=on` lifts that check for tests only.
- `src/starter.ts`: instances, updates (`updates.ts`), service setup (`service.ts`), sandbox
  (`sandbox.ts`).
- `src/release.ts`: manifest and signature. The private release key is never in the repository. The build reads it
  from `HUB_SIGNING_KEY` or `~/.config/in-browser/hub-signing-key.json`. Without it the build is
  unsigned: fine for tests, but hubs refuse it and `npm run deploy` stops.

**Trying it with the dev server:** `npm run hub:dev [-- <name>]` builds the sync process, asks the first time for
the link of “Add device” in Files on localhost and pairs, then runs it in its sandbox – state and synced folder in
`.hub-dev/<name>/` (ignored by git; delete it to start over). It meets the browser at the dev server the link came
from (`IN_BROWSER_ORIGIN`, kept in `.hub-dev/<name>/origin`) and writes the debug log (`IN_BROWSER_DEBUG=1`);
variables already set win, e.g. `IN_BROWSER_JOBS_LOCAL=on`. Devices on localhost are a group of their own, apart from in-browser.org. Changes to
`packages/files` or here need a restart (Ctrl+C, run it again).

Tests: Node specs next to the modules, and `e2e/hub.e2e.ts`, which runs the built sync process in its sandbox
together with two browsers – once meeting at the site's Worker, once at the hub itself.
