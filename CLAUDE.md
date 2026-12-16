# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Run all tests
npm test

# Run a single test by name
npx jest --testNamePattern="replaces existing locale segment"
```

Tests require `npm install` on first run (installs Jest). There is no build step — the extension is loaded unpacked directly from `stressless-switcher/`.

**Releasing:** colleagues install the extension unpacked (steps in `README.md`) and update with `git pull` (or a fresh copy of the folder) plus the popup's **Reload extension** button. Raise `version` in `manifest.json` when the extension's code changes. Edge Add-ons store publishing is set up but **not in use** (it needs a Partner Center business account): pushing a `v*` tag runs `.github/workflows/publish-edge.yml`, which would fail without the repo secrets `EDGE_PRODUCT_ID`, `EDGE_CLIENT_ID`, `EDGE_API_KEY`. Don't push `v*` tags unless asked. Store setup: `docs/PUBLISHING.md`.

`TODO.md` holds the long-term direction, open questions and a saved prompt; read it before design decisions.

## Architecture

This is a Manifest V3 extension, used in Microsoft Edge (Chromium, so it also runs in Chrome). Its folder is still called `stressless-switcher/`, but the extension is "Site Switcher" and covers all Ekornes brands (IMG is the one in active use).

**`stressless-switcher/sites.js`** — brand data and all pure URL logic, no DOM or `chrome.*`. Exposed as `self.Sites` (popup via `<script>`, service worker via `importScripts`, Jest via `require`). `BRANDS` holds every Ekornes brand: public `sites` (env `live`/`test`, `onAem`), AEM `contentRoot`, `languageMasters` (master → live copy markets) and `locales`. Functions: `parseUrl`, `aemToLive`, `liveToAem`, `switchMarket` (site or AEM), `toLanguageMaster`, `toLiveCopy`, `toAemView` (editor ↔ preview), and `getPageContext(url)`, which returns everything the popup renders (brand, env, market, master, live copies, markets, actions with `url`/`newTab` or `error`). Adding a brand, domain or market is a data change here. Tested in `sites.test.js`.

**`stressless-switcher/popup.js`** — the popup UI, loaded by `popup.html` (light theme, 360px wide). It renders `Sites.getPageContext()` for the active tab. Key sections:
- `LOCALES` / `LOCALE_MAP` / `LOCALE_RE` / `switchUrl` — the Stressless live-site list from `sites.js`, kept for the original tests.
- Pure helpers, exported and tested: `buildPlaces(ctx, url)` (the four "Open this page on" buttons: Live, Test site, Preview, Editor, each `current`/`ready`/`off` with a url or a reason), `brandAvailable` (brands with a site, or the brand of the current page, are pickable; the rest show "Coming soon"), `plainGroup`, `pagePath`.
- State: `tabUrl`, `ctx`, `brand`, `markets` (ctx.markets on the brand's own page, else `brand.locales`), `favs`.
- `renderPage()` — page card (market, env pill, path), places, language-master link, live-copy picker on a master, or an empty state when not on the shown brand. `renderMarkets()` — search, favourite chips (1–9) and the grouped market list; picking a market keeps you in the same place (test site, editor, preview) via `Sites.switchMarket`, or opens the brand's home in a new tab when not on its page.
- Brand menu (header), settings view (favourites drag-to-reorder, shortcuts, and a "Reload extension" button shown only for unpacked installs, i.e. no `update_url` in the manifest).
- Keyboard handler `onKey` — Tab/Shift+Tab while searching and Arrow keys move the highlight, Enter picks, 1–9 picks the Nth search result or Nth favourite, Escape closes the menu/settings/popup.
- Favourites are one array of codes in `chrome.storage.local` shared across brands; each brand shows only its own. Always async.

**`stressless-switcher/background.js`** — service worker. Handles `jump-aem-live` (Alt+Shift+J: AEM ↔ site, like the old bookmarklet; on failure shows a red "!" badge with the reason as tooltip) and the `open-switcher-global` command (system-wide shortcut). Falls back to opening `popup.html` as a standalone window when `chrome.action.openPopup()` is unavailable, passing `tabUrl`/`tabId`/`windowId` as query params. `popup.js` reads these params on init via `_paramTabUrl` etc. to target the correct tab and window.

**`popup.test.js`** (repo root) — Jest tests for the pure functions exported from `popup.js`: `detectLocale`, `switchUrl`, `isStressless`, `LOCALES`, `LOCALE_MAP`, `buildPlaces` and the other popup helpers. Mocks the `chrome` global before requiring the module.

## Key constraints

- Adding a locale, market or brand means editing `BRANDS` in `sites.js` only. Favourites are one list of codes shared across brands; each brand shows only its own.
- The extension has no build tooling, bundler, or TypeScript. Plain JS only.
- `chrome.storage.local` is always async — never assume favourites are available synchronously.
