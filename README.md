# in-browser

Tools that run entirely in the browser – no uploads, no backend, no tracking. This repository is one SvelteKit app
that serves the overview site and every tool on a single origin, so the tools can share browser storage.

| Folder | Content | Address |
| --- | --- | --- |
| `src/` | The app: overview page (launcher, installable as the app of the whole suite – the one app that takes files shared to it and offers “Open with”), thin routes per tool, Service Worker | https://in-browser.org |
| `tools/files` | `@in-browser/files-app`: file manager of the shared browser storage, connected folders on disk and servers (WebDAV, S3 – opened live), encrypted folders (gocryptfs, Cryptomator), sync with a folder on disk and between devices | https://in-browser.org/files |
| `tools/text-editor` | `@in-browser/text-editor`: text, Markdown and code editor (one file per page); CSV as an editable table, JSON/YAML/TOML/XML as an editable tree, previews | https://in-browser.org/text-editor |
| `tools/pdf-editor` | `@in-browser/pdf-editor`: view, search, print and annotate PDFs, organize pages, edit bookmarks, fill in forms (with their calculations, run sandboxed), open, protect and unprotect PDFs with passwords, edit properties, sanitize, export pages as pictures or a JW Library playlist, present them (comments shown and hidden in steps, speaker notes, presenter view, remote control from a phone) – the file changed in place | https://in-browser.org/pdf-editor |
| `tools/fonts` | `@in-browser/fonts`: the user's own fonts for every tool – added from the files or installed from the catalog of Fontsource (only when searched) | https://in-browser.org/fonts |
| `tools/start` | `@in-browser/start`: Start Page – widgets for links, favourite tools, searches, news feeds, weather, recently opened documents, a folder, media, a note and the suite's state, the same on every device | https://in-browser.org/start |
| `tools/media-player` | `@in-browser/media-player`: Media Player – pictures, videos and music of a folder, a playlist (`.m3u8`) or a file, a slideshow in full screen, steered from a phone | https://in-browser.org/media-player |
| `tools/jwl-files` | `@in-browser/jwl-files`: JWL Files – JW Library backups (`.jwlibrary`) and playlists (`.jwlplaylist`) looked into, tidied up, edited and merged | https://in-browser.org/jwl |
| `tools/screen-capture` | `@in-browser/screen-capture`: record, edit and export screen videos; mark up pasted screenshots | https://in-browser.org/screen-capture |
| `packages/brand` | `@in-browser/brand`: header, footer, theme, language logic, PWA, toasts, dialogs, context menu | – |
| `packages/files` | `@in-browser/files`: shared file system (OPFS) with connected sources (`/:c/<id>`: folders on disk, WebDAV, S3, encrypted folders of My files in the gocryptfs or Cryptomator format), live access to other devices, guest shares (synced into the guest's browser), media in pieces, file dialog, formats, files from and to other apps (share target, “Open with”, “Send …”), folder and device sync | – |
| `packages/ink` | `@in-browser/ink`: ink core of the drawing tools – strokes, shapes and pictures on pages, pen math (pressure, smoothing, outlines, shape recognition, snapping) | – |
| `packages/pdf` | `@in-browser/pdf`: PDF.js and pdf-lib loaded on demand, PDF pages rendered in blocks for tiles, changes written as incremental updates, the standard security handler (passwords, AES-256 protection), fonts embedded as subsets, form scripts in a QuickJS sandbox | – |
| `packages/graphics` | `@in-browser/graphics`: colors, icons, shapes, fields, formatted text with its fonts and commands, the user's own fonts (`/.apps/fonts/`), barcodes of the drawing tools | – |
| `packages/jwl` | `@in-browser/jwl`: reads and writes JW Library backups and playlists (the database with sql.js in a worker, streamed as a ZIP), merges backups, writes playlists of pictures and videos | – |
| `packages/media` | `@in-browser/media`: the player shared by the Media Player and the Start Page (queue, stage, controls, Media Session), M3U playlists read and written line for line, the remote control's protocol over the live channel `play` | – |
| `packages/meet` | `@in-browser/meet`: the meeting point of the device sync – rooms that pass encrypted packets on between the devices in them and keep none; the core the site's Worker runs (`src/worker/`, one Durable Object per room) | – |
| `packages/jobs` | `@in-browser/jobs`: jobs – what a browser can't do and the user's hub can (fetching news feeds whose servers keep web pages out, the weather from Open-Meteo), kept as synced files under `/.apps/jobs/` and asked for on the live channel `jobs`; its own forgiving feed reader | – |
| `packages/hub` | `@in-browser/hub`: always-on device for the device sync, runs in Node ([README](packages/hub/README.md), [user guide](https://in-browser.org/help/hub)) | https://in-browser.org/hub/install.sh |

Each tool is its own npm workspace package with its logic, components and texts; the app only has a few route
files per tool (`src/routes/<tool>/`). Tools never import from each other – shared code lives in `packages/` and is
consumed as source.

User help is on the site, not here: https://in-browser.org/help (pages in `src/routes/help/`, texts of the suite in
`src/lib/i18n/help.*.ts`, each tool's in its `src/i18n/help.*.ts`, also shown in the tool's help window).

Your devices sync their files with each other through one meeting point: every device – a browser or the hub –
keeps WebSockets to it (`packages/files/src/p2p/meeting.ts`), and it passes their packets on without storing or
reading them (`packages/meet`, run by the site's Worker in `src/worker/` – or, when the user names one, by a hub
under their own host name, `packages/hub/src/web.ts`; then nothing between the devices passes the site). Every connection between two devices is
encrypted end to end (`packages/files/src/p2p/pass.ts`), and transfers have connections of their own beside the
one for live messages. Every device keeps a ledger of what it has (`packages/files/src/p2p/ledger.ts`): a version per file says which
changes of which devices it holds, so a device with an older version takes the newer one from any other device,
and only changes made apart are a conflict. Both syncs (devices and a folder on disk) share one way of applying changes
(`packages/files/src/sync/apply.ts`): of two versions changed apart the later one wins, the other one becomes a
conflict copy (none for hidden tool data under `/.apps`), and what the user
deletes goes into the synced trash `/.in-browser-trash/` (`packages/files/src/trash.ts`); what a sync replaces or
deletes is kept per device as an earlier version (`packages/files/src/sync/versions.ts`). Folders a device doesn't
sync open live from a device that has them (live requests on the same connections, `packages/files/src/p2p/live.ts`).
A guest share gives one folder or file to a browser outside the group (by link, QR code or four words): the guest
gets a copy kept in sync by the same sessions (`packages/files/src/p2p/session.ts`, `share-tree.ts`) and deleted
when the share ends. The hub also does **jobs** for the user's devices (`packages/jobs`): a job is a synced file
holding a request and its result, done by whoever can – the hub, or a browser where it may (a feed whose server
lets web pages read it) – never by a backend of ours. How this looks to users:
https://in-browser.org/help/sync and https://in-browser.org/help/connected; which servers see an IP address:
https://in-browser.org/data-protection (`src/lib/third-parties.ts`, checked against the code by `third-parties.spec.ts`).

Stack: SvelteKit with Svelte 5 (runes), Tailwind CSS 4 + daisyUI 5, TypeScript, Vitest, Playwright. The UI is
available in English and German (following the browser language).

## Development

```sh
npm install         # once (Node 26, see .node-version)
npm run dev         # overview and all tools (http://localhost:5173)
npm run check       # type check
npm test            # unit tests (Node) and browser tests (headless Chromium)
npm run build       # static build into build/ (scripts/csp.ts then allows the pages' inline scripts by hash in
                    # build/_headers), plus the hub into build/hub/
npm run test:e2e    # build, then end-to-end tests against the local Worker
npm run icons       # rewrite favicons and app icons (SVG, PNG copies via Playwright) from packages/brand/src/tool-icons.ts
npm run hub:dev  # a hub for the browser on localhost (packages/hub/README.md#development)
```

Browser tests and end-to-end tests need Chromium for Playwright once:

```sh
npx playwright install chromium
```

## Deployment

The whole site is one Cloudflare Worker (`in-browser`: static assets, and the meeting point of the device sync as
Durable Objects within the free plan; custom domain `in-browser.org`).

```sh
npx wrangler login      # once, opens the browser
npx wrangler whoami     # right account?
npm run deploy:check    # build + dry run, nothing is uploaded
npm run preview:cf      # local preview with real asset behaviour (http://localhost:8787)
npm run deploy          # build + upload
```

Deploying needs the hub release key, otherwise it stops before uploading (see
[packages/hub](packages/hub/README.md#development)). Header rules (CSP, Permissions-Policy per tool,
caching) are in `static/_headers`. The footer of the overview shows the commit the site was built from.

## How this was built

in-browser is a co-work of Benjamin and Claude as an AI pair programmer: ideas, decisions
and testing by Benjamin, much of the implementation written together with Claude.

## License

Copyright © 2026 Benjamin Schwarze

[GNU General Public License, version 3](LICENSE) (`GPL-3.0-only`): use, change and pass it on freely; whoever passes
it on, changed or not, does so under the same license and with the source code. It comes without any warranty.
Versions up to commit `284d5d3` were published under the MIT License. Bundled third-party software and its licenses
are listed in
[THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
