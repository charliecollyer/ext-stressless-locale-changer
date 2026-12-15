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

**Releasing:** pushing a `v*` tag runs `.github/workflows/publish-edge.yml`, which tests, checks the tag matches `manifest.json`'s `version`, zips `stressless-switcher/` and submits it to the Edge Add-ons store via the v1.1 publishing API. Credentials are the repo secrets `EDGE_PRODUCT_ID`, `EDGE_CLIENT_ID`, `EDGE_API_KEY`. Setup and release steps for the user: `docs/PUBLISHING.md`.

## Architecture

This is a Manifest V3 Chrome extension.

**`stressless-switcher/sites.js`** — brand data and all pure URL logic, no DOM or `chrome.*`. Exposed as `self.Sites` (popup via `<script>`, service worker via `importScripts`, Jest via `require`). `BRANDS` holds every Ekornes brand: public `sites` (env `live`/`test`, `onAem`), AEM `contentRoot`, `languageMasters` (master → live copy markets) and `locales`. Functions: `parseUrl`, `aemToLive`, `liveToAem`, `switchMarket` (site or AEM), `toLanguageMaster`, `toLiveCopy`, `toAemView` (editor ↔ preview), and `getPageContext(url)`, which returns everything the popup renders (brand, env, market, master, live copies, markets, actions with `url`/`newTab` or `error`). Adding a brand, domain or market is a data change here. Tested in `sites.test.js`.

**`stressless-switcher/popup.js`** — the entire app. Loaded by `popup.html`. Key sections:
- `LOCALES` / `LOCALE_MAP` / `LOCALE_RE` / `switchUrl` — the Stressless live-site list from `sites.js`, kept for the original tests. The popup itself uses `brand`, `brandLocales`, `brandMap` and `ctx` (the page context), set by the brand picker.
- `renderPageActions()` — buttons from `ctx.actions` (open on site / in AEM, language master ↔ live copies); unavailable ones are disabled with the reason shown.
- `renderSwitchTab(activeCode, favs, filter)` — re-renders the full locale list on every input event. Favourites section appears only when `filter` is empty. Search results section always runs (even unfiltered).
- `makeLocaleItem(locale, activeCode, favs, shortcutNum, isSearchBadge)` — creates a single locale row DOM element. `shortcutNum` controls the badge (1–9 for favourites when search is empty, 1–9 for search results otherwise). All click/fav logic is attached here.
- Keyboard handler (`keydown` on `document`) — Tab/Shift+Tab cycle results, Arrow keys navigate, Enter picks, 1–9 jumps to Nth search result while typing, or Nth favourite when search is empty, Escape closes.
- Favourites are persisted via `chrome.storage.local` (array of locale codes). Always loaded async via `loadFavourites(cb)`.

**`stressless-switcher/background.js`** — service worker. Handles `jump-aem-live` (Alt+Shift+J: AEM ↔ site, like the old bookmarklet; on failure shows a red "!" badge with the reason as tooltip) and the `open-switcher-global` command (system-wide shortcut). Falls back to opening `popup.html` as a standalone window when `chrome.action.openPopup()` is unavailable, passing `tabUrl`/`tabId`/`windowId` as query params. `popup.js` reads these params on init via `_paramTabUrl` etc. to target the correct tab.

**`popup.test.js`** (repo root) — Jest tests for the pure functions exported from `popup.js`: `detectLocale`, `switchUrl`, `isStressless`, `LOCALES`, `LOCALE_MAP`. Mocks the `chrome` global before requiring the module.

## Key constraints

- Adding a locale, market or brand means editing `BRANDS` in `sites.js` only. Favourites are one list of codes shared across brands; each brand shows only its own.
- The extension has no build tooling, bundler, or TypeScript. Plain JS only.
- `chrome.storage.local` is always async — never assume favourites are available synchronously.
