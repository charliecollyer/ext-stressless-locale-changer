# TODO

## Long-term direction: one extension for all Ekornes brands

> **Note for Claude:** this is background for every task in this file, not a task in itself. Keep it in mind when making design decisions.

This extension started as a Stressless locale switcher, but it should eventually become a toolkit for **Ekornes** covering all its brands: **IMG, Stressless, Ekornes, Interior Solutions, Svane**, and others to come.

What that means for new work:
- Don't hard-code anything to one brand. Keep per-brand details (domains, AEM content paths, live domains, locale lists) in one place, as data, so adding a brand means adding an entry rather than new code.
- Features such as locale switching and AEM preview → live page should work the same way across brands.
- The extension's name, description and UI text will eventually need to move from "Stressless" to something Ekornes-wide.

---

## Publish automatically to the Microsoft Edge Add-ons store

**Status:** workflow and guide written. Still to do (by me): steps 1–5 of `docs/PUBLISHING.md` (Partner Center account, first manual submission, hidden listing, API credentials, GitHub secrets), then a first test release with a version tag. Remove this section once a tagged release has gone through.

Set up automatic publishing of this extension to the Microsoft Edge Add-ons store using a GitHub Action.

### Context

- I use Microsoft Edge, not Chrome. The extension lives in `stressless-switcher/` (Manifest V3, plain JS, no build step).
- I want to publish it as a **hidden** listing on the Edge Add-ons store, which is free.
- I want to avoid anything that costs money.

### What I want

1. **A GitHub Actions workflow** in `.github/workflows/` that:
   - [x] runs when I push a version tag (e.g. `v1.2.0`)
   - [x] runs `npm test` first and stops if the tests fail
   - [x] checks that the tag matches the `"version"` in `stressless-switcher/manifest.json`
   - [x] zips the contents of `stressless-switcher/` (with `manifest.json` at the root of the zip)
   - [x] uploads the zip with the Microsoft Edge Add-ons publishing API and submits it for review
   - [x] reads all credentials from GitHub repository secrets, never hard-coded

2. **Check the API docs first.** Before writing the workflow, check the current Microsoft Edge Add-ons publishing API docs so the endpoints and auth method are up to date. Tell me if anything has changed from what you expected.

3. **A short step-by-step guide** for someone non-technical, in a new file `docs/PUBLISHING.md`, covering:
   - [x] registering a free developer account in Microsoft Partner Center
   - [x] doing the first submission by hand, if the API can only update an existing listing
   - [x] setting the listing to hidden
   - [x] getting the API credentials and adding them as GitHub secrets (with the exact secret names the workflow uses)
   - [x] how to release an update: bump the version in `manifest.json`, commit, tag, push

4. **README link.** Add a link to the new guide in `README.md`.

### How to pick this up

Start a new session and say: "Do the Edge Add-ons publishing task in TODO.md." Remove this section from the file (or tick everything off) when it's done.

---

## Jump between AEM and the live site (IMG first)

**Status:** built for IMG (Dec 2026): `sites.js`, popup buttons and the Alt+Shift+J shortcut. Still open: homepage path check, production domains, rename. This replaces the earlier "AEM preview → live page" plan: it now works in both directions and supports the Universal Editor.

Jump between an IMG page in AEM and the same page on the live site, in both directions.

### What it does

- In the AEM editor → open the live page in a **new tab** (so AEM stays open).
- On an AEM preview page → load the live page in the **same tab**.
- On the live site → open that page in the AEM Universal Editor in a **new tab**.

### Examples

- AEM editor (Universal Editor — the page path sits after the `#`):
  `https://author-p221173-e2331669.adobeaemcloud.com/ui#/@ekornes/aem/universal-editor/canvas/author-p221173-e2331669.adobeaemcloud.com/content/imgcomfort/en-gb/img-home/services/find-a-store.html`
- AEM preview:
  `https://author-p221173-e2331669.adobeaemcloud.com/content/imgcomfort/en-gb/img-home/services/find-a-store.html`
- Live:
  `https://www-test.imgcomfort.com/en-gb/img-home/services/find-a-store`

### Settings (keep these in one place, they'll change)

- Live domain: `https://www-test.imgcomfort.com` (will move to production later)
- Author host: `author-p221173-e2331669.adobeaemcloud.com`
- Editor prefix: `https://<author host>/ui#/@ekornes/aem/universal-editor/canvas/<author host>/content/imgcomfort`
- Allowed markets: `global, en-us, en-gb, de-de, en-nz, en-ca, fr-ca, en-au, en-se, en-no, en-dk, ja-jp, th-th`

Store these as one per-brand settings entry (IMG now; Stressless and the other Ekornes brands later — see "Long-term direction" above), so adding a brand is data, not code.

### AEM → live

1. Search the full URL (including the hash, URL-decoded) for `/content/imgcomfort/` and take the path from there. This covers the Universal Editor, the older `/editor.html/` view, and preview pages.
2. Drop any query string or hash, and the `.html` extension.
3. The first segment is the market (e.g. `en-gb`, `global`). Lower-case it and turn `_` into `-`. It must be in the allowed list.
4. Live URL = live domain + `/` + the path.
5. New tab if the URL contains `/ui#` or `/editor.html/`, otherwise same tab.

### Live → AEM

1. Only on the live domain.
2. Take the pathname, dropping any query string, hash and trailing slash.
3. The first segment must be an allowed market.
4. Editor URL = editor prefix + path + `.html`, opened in a new tab.

### Edge cases

- `/content/imgcomfort/language-masters/...` → don't redirect. Show: "Language master pages aren't on the live site. Open the market version of the page instead (e.g. UK or US)."
- Market not recognised → don't redirect. Show: "Couldn't work out the market from this page's address."
- Not an IMG page in AEM or on the live site → do nothing, or disable the action if that fits the extension better.
- **Not tested yet:** live homepages (just `/en-gb/`). Not sure whether AEM stores those as `/content/imgcomfort/en-gb.html` or somewhere else — check before building.
- Redirects or vanity URLs on the live site won't map to a real AEM page. The "couldn't work out" message is fine for now.

### Code requirements

- Keep the two conversions as small, separate, pure functions next to each other (e.g. `aemToLive(url, settings)` and `liveToAem(url, settings)`), returning a result such as `{ url, newTab }` or `{ error }` rather than navigating or alerting themselves.
- Converting there and back should give the original URL. Add Jest tests for this, alongside the existing ones in `popup.test.js`. Note the round trip is exact for **live → editor → live** and **editor → live → editor**. Starting from a *preview* URL, the round trip comes back as the *editor* URL, since live → AEM always opens the editor.
- The functions will be needed by both `popup.js` and `background.js` (if there's a keyboard shortcut or right-click menu), so they should probably live in their own shared file. The service worker can load it with `importScripts`, the popup with a `<script>` tag, and Jest with `require`.

### Suggested placement (to confirm before building)

The extension today is a toolbar popup (opened with Alt+Shift+L) plus a background service worker that handles a system-wide shortcut. Suggested mix:

1. **Keyboard shortcut** (main way in): a new entry in `manifest.json` → `commands`, handled in `background.js`. It acts straight away with no popup, like the bookmarklet. Users can change the key at `edge://extensions/shortcuts`.
2. **Button in the popup:** "Open live page" / "Open in AEM", shown only when the current tab is an IMG AEM or live page. The popup is also the natural place to show the error messages.
3. **Right-click menu entry (optional):** limited to the author host and live domain, so it only appears where it works. Needs the `contextMenus` permission.

`activeTab` (already granted) should give access to the tab's URL when the shortcut, popup or menu is used, so extra host permissions may not be needed — check this.

### Still to plan / open questions

- **Homepages:** what path does AEM use for `/en-gb/` (see edge cases)?
- **Market format in AEM paths:** the first draft of this plan allowed for two-segment markets (`/gb/en/` or `/en/gb/`). The new bookmarklet only handles one segment (`en-gb` / `en_gb`). Confirm that AEM always uses one segment, then drop the two-segment case.
- **Messages from the keyboard shortcut:** with no popup open, where should the error messages appear (a browser notification, a badge on the toolbar icon, or open the popup and show them there)?
- **Moving from test to production:** while the live domain changes, should live → AEM recognise both `www-test.imgcomfort.com` and the production domain for a while?
- **Locale switching on IMG:** the IMG live site has market segments in its URLs like Stressless does, so the existing locale switcher could work there too, with IMG's market list. That fits the Ekornes-wide direction.
- **Extension name:** the manifest still calls it "Stressless Locale Switcher". Rename it when the scope widens (this also affects the Edge Add-ons listing).

### Later, not now

- Same for Stressless pages (`/content/stressless/...`) with its own live domain, then the other Ekornes brands.

### Reference: working bookmarklet

This all works today as a bookmarklet, so use it as the reference logic:

```javascript
javascript:(()=>{const LIVE='https://www-test.imgcomfort.com';const AUTHOR='author-p221173-e2331669.adobeaemcloud.com';const ED='https://'+AUTHOR+'/ui#/@ekornes/aem/universal-editor/canvas/'+AUTHOR+'/content/imgcomfort';const OK=['global','en-us','en-gb','de-de','en-nz','en-ca','fr-ca','en-au','en-se','en-no','en-dk','ja-jp','th-th'];const bad=()=>alert('Couldn\'t work out the market from this page\'s address.');const u=decodeURIComponent(location.href);if(u.startsWith(LIVE+'/')){const s=location.pathname.split('/').filter(Boolean);if(!OK.includes((s[0]||'').toLowerCase())){bad();return;}window.open(ED+'/'+s.join('/')+'.html','_blank');return;}const i=u.indexOf('/content/imgcomfort/');if(i<0){alert('This isn\'t an IMG page in AEM or on the live site.');return;}const s=u.slice(i+20).split(/[?#]/)[0].replace(/\.html$/,'').split('/').filter(Boolean);if(s[0]==='language-masters'){alert('Language master pages aren\'t on the live site. Open the market version of the page instead (e.g. UK or US).');return;}const loc=(s[0]||'').toLowerCase().replace('_','-');if(!OK.includes(loc)){bad();return;}const url=LIVE+'/'+[loc,...s.slice(1)].join('/');if(/\/ui#|\/editor\.html\//.test(u))window.open(url,'_blank');else location.href=url;})();
```

### How to pick this up

Start a new session and say: "Do the AEM ↔ live task in TODO.md." Remove this section from the file when it's done.

---

## Reference: Safari extension prompt (for my own use — not a task)

> **Note for Claude:** this section is a saved prompt for me to copy and use elsewhere later. Do not work on it or act on it.

```text
Build a Safari web extension called "Stressless Locale Switcher".

PURPOSE
It's a productivity tool for quickly switching the current stressless.com page between country/language versions of the site. stressless.com URLs contain a locale code as a path segment, for example:
  https://www.stressless.com/[LOCALE-CODE]/some/page
Switching locale keeps the rest of the URL exactly the same and replaces only the locale segment, then loads the new URL in the same tab.

LOCALES
There are 32 locales. Each has a group (shown as a heading in the list), a code (the URL segment) and a display name. Keep them in one array in the code so adding a new locale only means adding one entry. Here is the full list:
(format: code - display name, listed under each group in the order they should appear)
  Group "🌐 Global":
    global - Global
  Group "🌍 English":
    en - United States
    en-au - Australia
    en-ca - Canada
    en-gb - United Kingdom
    en-hk - Hong Kong
    en-ie - Ireland
    en-nz - New Zealand
    en-sg - Singapore
    en-tt - Trinidad & Tobago
  Group "🇩🇪 German":
    de-de - Germany
    de-at - Austria
    de-ch - Switzerland
  Group "🇫🇷 French":
    fr-fr - France
    fr-ca - Canada
    fr-be - Belgium
    fr-ch - Switzerland
  Group "🇪🇸 Spanish":
    es-es - Spain
    es-mx - Mexico
  Group "🌐 Other":
    it-it - Italy
    nl-nl - Netherlands
    nl-be - Belgium – Flemish
    pt-br - Brazil
  Group "🌍 Nordics":
    nb-no - Norway
    sv-se - Sweden
    fi-fi - Finland
    da-dk - Denmark
  Group "🌏 APAC":
    ja-jp - Japan
    ko-kr - South Korea
    zh-tw - Taiwan
    th-th - Thailand
    tr-tr - Turkey

POPUP LAYOUT
1. Header: shows the locale detected from the current tab's URL (its code and name), or "(none)" if the page isn't a stressless.com page with a recognised locale.
2. Two tabs at the top: "Switch" and "Manage favourites".
3. Switch tab:
   - A search box at the top that is focused automatically when the popup opens. Placeholder text: "Filter… (1–9 to pick result or favourite)".
   - Below it, the locale list:
     a. When the search box is empty and the user has favourites, a "★ Favourites" section appears first, listing favourites in the user's chosen order, numbered 1–9.
     b. Then all locales, grouped under their group headings.
   - Each row shows: a small number badge, the locale code (monospace), the locale name, and a star button to add or remove it as a favourite.
   - The locale that matches the current page is highlighted as "active".
   - Typing in the search box filters the list as you type. Matching is case-insensitive and checks the locale code, name and group name. For example, typing "fre" shows French: France, Canada, Belgium, Switzerland.
   - While searching, the favourites section is hidden and the first 9 matching results get number badges 1–9 in the order they appear.
   - If nothing matches, show a "No results" message.
   - Clicking any row switches to that locale.
4. Manage favourites tab:
   - Lists favourites in order, each with its number, code, name, a drag handle (⠿) and a remove (×) button.
   - Favourites can be reordered by drag and drop. The order sets their 1–9 shortcut numbers.
   - If there are no favourites, show: "No favourites yet. Star locales in the Switch tab."
   - A link to the browser's keyboard-shortcut settings page.

KEYBOARD CONTROLS (inside the popup)
- Typing filters the list.
- Number keys 1–9 (top row or numpad, with or without Shift):
  - while the search box has text: switch to the Nth result in the visible list
  - while the search box is empty: switch to the Nth favourite
  - number keys never type into the search box, because no locale code or name contains a digit
  - ignore numbers pressed together with Ctrl, Cmd or Alt
- Tab / Shift+Tab (while searching) and Up/Down arrows: move a highlight up and down the list, wrapping round at the ends. Reset the highlight whenever the search text changes.
- Enter: switch to the highlighted row, or to the first row if nothing is highlighted.
- Escape: close the popup.

OPENING THE POPUP
- A keyboard shortcut opens it: Alt+Shift+L by default (Option+Shift+L on Mac), user-customisable.
- If the platform supports it, an optional second, system-wide shortcut with no default key. If the popup can't be opened programmatically, open the popup page in a small standalone window instead, passing the target tab's URL and ID so switching still affects the right tab.

FAVOURITES STORAGE
- Save favourites as an ordered array of locale codes in the extension's local storage (browser.storage.local), so they persist between sessions.
- Storage reads are asynchronous; never assume favourites are available immediately.

TECHNICAL REQUIREMENTS
- Manifest V3 web extension, plain JavaScript, HTML and CSS, with no frameworks, bundlers or build step.
- Permissions: only what's needed (tabs/activeTab and storage, plus host access to stressless.com if required).
- Keep these as pure, testable functions:
  - detectLocale(url): returns the locale code found in a stressless.com URL, or null
  - switchUrl(url, newCode): returns the URL with the locale segment replaced
  - isStressless(url): returns true if the URL is a stressless.com page
- Style: compact dark theme, small fonts (about 12px), monospace for locale codes, a blue accent for the active locale and for number badges.
```
