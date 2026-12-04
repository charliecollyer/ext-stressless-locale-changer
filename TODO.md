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

## AEM preview → live page

**Status:** not started. Parked for later. A bookmarklet (below) does the job for now.

When I'm on a page in the AEM author environment, one action should take me to the same page on the live site, for the right market.

### What it does

Take the current tab's URL, convert the AEM author path into the live site URL, and load it (same tab for now, but happy to discuss a new-tab option).

### Example

- Author: `https://author-p221173-e2331669.adobeaemcloud.com/content/imgcomfort/en-gb/img-home/services/find-a-store.html`
- Live: `https://www-test.imgcomfort.com/en-gb/img-home/services/find-a-store`

### Conversion rules

1. Only run on the AEM author host (`author-p221173-e2331669.adobeaemcloud.com`) for paths under `/content/imgcomfort/`.
2. Strip a leading `/editor.html` if present (the page might be open in the AEM page editor).
3. Strip the `.html` extension, and drop any query string or hash (e.g. `?wcmmode=disabled`).
4. The first part of the path after `/content/imgcomfort/` is the market. Map it to a live locale:
   - Allowed live locales: `global, en-us, en-gb, de-de, en-nz, en-ca, fr-ca, en-au, en-se, en-no, en-dk, ja-jp, th-th`
   - I haven't confirmed exactly how AEM writes the market in author paths, so handle these possibilities:
     - single segment: `/en-gb/` or `/en_gb/` → `en-gb`
     - two segments, either order: `/gb/en/` or `/en/gb/` → `en-gb` (check against the allowed list)
     - `/global/` → `global`
5. Live URL = live domain + `/` + locale + `/` + the rest of the path.
6. The live domain is currently `https://www-test.imgcomfort.com`, but this will change to production, so keep it as a single setting/constant that's easy to update.

### Edge cases

- `/content/imgcomfort/language-masters/...` → these aren't published, so don't redirect. Show a short message: "Language master pages aren't on the live site. Open the market version of the page instead."
- Market not recognised → don't redirect; show "Couldn't work out the market from this page's address."
- Not an AEM IMG page at all → don't do anything (or disable the action on non-AEM pages if that fits the extension better).

### Nice to have (later, not now)

- Same feature for Stressless pages (`/content/stressless/...`) with its own live domain, and then the other Ekornes brands (see "Long-term direction" above). Build the IMG version so brands are data, not code.
- The reverse: from a live page, jump back to the AEM author page.

### Before building

- Look at how the extension is currently structured and suggest where this fits best (toolbar button, context menu, keyboard shortcut, etc.) before writing code.
- Keep the URL conversion in its own small pure function so it's easy to test (add Jest tests alongside the existing ones in `popup.test.js`) and extend.
- The extension will need host permission for the AEM author host.

### Reference: working bookmarklet

This already works as a standalone bookmarklet, so use it as the reference logic:

```javascript
javascript:(()=>{const LIVE='https://www-test.imgcomfort.com';const OK=['global','en-us','en-gb','de-de','en-nz','en-ca','fr-ca','en-au','en-se','en-no','en-dk','ja-jp','th-th'];const p=location.pathname.replace(/^\/editor\.html/,'').replace(/\.html$/,'');const m=p.match(/^\/content\/imgcomfort\/(.+)$/);if(!m){alert('This isn\'t an IMG page in AEM.');return;}const s=m[1].split('/');if(s[0]==='language-masters'){alert('Language master pages aren\'t on the live site. Open the market version of the page instead (e.g. UK or US).');return;}let loc,rest;const one=s[0].toLowerCase().replace('_','-');if(OK.includes(one)){loc=one;rest=s.slice(1);}else{const a=(s[1]+'-'+s[0]).toLowerCase(),b=(s[0]+'-'+s[1]).toLowerCase();loc=OK.includes(a)?a:OK.includes(b)?b:null;rest=s.slice(2);}if(!loc){alert('Couldn\'t work out the market from this page\'s address.');return;}location.href=LIVE+'/'+loc+'/'+rest.join('/');})();
```

### How to pick this up

Start a new session and say: "Do the AEM preview → live page task in TODO.md." Remove this section from the file when it's done.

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
