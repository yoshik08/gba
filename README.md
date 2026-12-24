<p align="center">
  <img src="public/icons/icon-192.png" width="96" alt="gba icon">
</p>

<h1 align="center">gba</h1>

<p align="center">
  <img alt="Runs in the browser" src="https://img.shields.io/badge/platform-browser%20%C2%B7%20PWA-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
  <img alt="mGBA in WebAssembly" src="https://img.shields.io/badge/core-mGBA%20WASM-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
  <img alt="Works offline" src="https://img.shields.io/badge/offline-yes-f5f5f7?style=for-the-badge&labelColor=1c1c1e">
</p>

<p align="center">
  <a href="https://yoshik.xyz/gba"><b>Open gba</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#faq">FAQ</a>
  &nbsp;·&nbsp;
  <a href="#local-preview">Local preview</a>
  &nbsp;·&nbsp;
  <a href="#deploy">Deploy</a>
</p>

<p align="center"><a href="https://yoshik.xyz/gba"><img src="docs/shelf.webp" width="880" alt="A shelf of games; one is picked and starts, light spilling off the screen"></a></p>

**gba is a Game Boy Advance emulator that runs in your browser,** at [yoshik.xyz/gba](https://yoshik.xyz/gba). It's mGBA compiled to WebAssembly, with a game library, cloud saves and save states behind a Google sign-in, and it keeps working offline once installed.

<table>
  <tr><td><b>Where</b></td><td><a href="https://yoshik.xyz/gba">yoshik.xyz/gba</a>, in any modern browser. Installable as an app (PWA)</td></tr>
  <tr><td><b>Sign-in</b></td><td>Google. <a href="https://yoshik.xyz/gba/play?demo">Dusk Fox</a>, a small homebrew game, plays without one</td></tr>
  <tr><td><b>Games</b></td><td>The <code>.gba</code> files in a private Google Drive folder, streamed through the backend only, never public. No ROMs are included in this repo</td></tr>
  <tr><td><b>Saves</b></td><td>In-game saves and save states are stored per Google account</td></tr>
  <tr><td><b>Offline</b></td><td>Games you've played or downloaded keep working offline, and offline saves sync when you're back</td></tr>
</table>

## Features

- **mGBA in the browser.** The real mGBA core, compiled to WebAssembly, with 2× fast-forward.
- **A shelf** of the games in your Drive folder. The picked box turns to face you; below it, everything in a grid with search.
- **Cloud saves.** In-game saves and save states live in MongoDB, keyed by your Google account's `sub`, so they follow you between devices.
- **Offline play.** Install it as an app. Games you've played, or downloaded from the details sheet, keep working offline. In-game saves made offline sync when you're back online.
- **Phone and desktop.** On-screen touch controls, the keyboard, or a gamepad.

<p align="center"><a href="https://yoshik.xyz/gba/play?demo"><img src="docs/phone.webp" width="360" alt="Dusk Fox on a phone, in an indigo shell"></a></p>

## FAQ

**Where do the games come from?**
From one private Google Drive folder that the deployment points at. A service account reads it with Drive's read-only scope, and the backend streams each ROM to signed-in players. ROMs are never public, and this repo contains none.

**Do my saves follow me to another device?**
Yes. In-game saves and save states are stored in MongoDB against your Google account.

**Can I play without internet?**
Yes, for games you've already played or downloaded from the details sheet. Saves you make offline sync when you're back online.

**Can I try it without Google or a database?**
Yes. The [local preview](#local-preview) mocks the whole backend and signs you in as "Local Player".

## Local preview

No Google or MongoDB needed:

```
npm install
npm run dev:local        # http://localhost:5173/gba  (Vite, hot reload)
npm run preview:local    # production build at http://localhost:5173/gba
```

`dev:local` runs Vite behind the same rewrites as `vercel.json`, with an in-process mock of `/gba/api/*`. You're signed in as "Local Player", and data lives in `.local/` (gitignored).

- Put your own `.gba` files in `.local/roms/` to play them locally.
- `.local/roms/Input Test.gba` is generated (`npm run test:rom`): a tiny ROM where the D-pad moves a square, A/B/L recolour it, A plays a tone, Start writes SRAM, and the top row shows a frame counter.
- The mock lists a dozen well-known titles so the library looks real. They all load the test ROM.
- Visit `/gba/api/auth/logout` to see the signed-out page, and `/gba/api/auth/callback/google` to sign back in.

## QA

With `npm run dev:local` (or `preview:local`) running:

```
npm run qa                     # gameplay + offline + performance
node tests/qa/play.mjs         # input, 2× fast-forward, tab switching, saves (46 checks)
MOBILE=1 W=390 H=844 node tests/qa/play.mjs   # same, phone portrait
node tests/qa/offline.mjs      # PWA + offline play
node tests/qa/perf.mjs         # 60 fps under CPU throttling, input latency, scroll
```

Set `BASE=http://localhost:4173` to point the suites at another port. Everything runs headless.

`tests/qa/shots.mjs`, `views.mjs` and `library-views.mjs` take screenshots for visual review. Set `OUT=<dir>` for `shots.mjs`. The other two write to a hard-coded Windows path, so edit `out` before running them on another machine.

## Deploy

Vercel builds with `npm run build`, which copies the mGBA WASM core and runs `vite build` into `dist/`. The serverless functions in `api/` need:

| Variable | Used for |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `SESSION_SECRET` | Signing the session cookie |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Service account that reads the ROMs (Drive read-only scope) |
| `GBA_DRIVE_FOLDER_ID` | Drive folder that holds the ROMs. Share it with the service account |
| `MONGODB_URI` | In-game saves and save states |

To run against the real backend, put these in `.env.local` and run `npx vercel dev`. It uses `npm run dev`, which serves Vite with the cross-origin isolation headers the WASM core needs.

## Credits

- Emulator core: [mGBA](https://mgba.io), via the [`@thenick775/mgba-wasm`](https://www.npmjs.com/package/@thenick775/mgba-wasm) build
- Icons: [Phosphor](https://phosphoricons.com). Fonts: cuts of Google Sans Flex
- Game Boy Advance is a trademark of Nintendo. This project isn't affiliated with Nintendo. Play only games you own.

## The interface

- **The shelf** (`src/shelf.js`): every game stands spine-out in the colour of its cover, and the picked one turns to face you. Arrow keys, drag, trackpad or a controller move it. Only the visible boxes exist in the page.
- **Titles** (`src/lib/fit.js`) are stretched along the font's width axis until each line spans the page.
- **Player:** six shell colours, LCD pixels, light from the running picture, and a cover that sharpens as the game downloads.
- **Dusk Fox** (`public/demo/`) is a small homebrew game that runs at `/gba/play?demo` without an account. It never calls the API; its save states stay on the device.
