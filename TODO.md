# TODO

## Long-term direction: one extension for all Ekornes brands

> **Note for Claude:** this is background for every task in this file, not a task in itself. Keep it in mind when making design decisions.

This extension started as a Stressless locale switcher, but it should eventually become a toolkit for **Ekornes** covering all its brands: **IMG, Stressless, Ekornes, Interior Solutions, Svane**, and others to come.

What that means for new work:
- Don't hard-code anything to one brand. Keep per-brand details (domains, AEM content paths, live domains, locale lists) in one place, as data, so adding a brand means adding an entry rather than new code.
- Features such as locale switching and AEM preview → live page should work the same way across brands.
- Done (Dec 2026): the extension is now "Site Switcher". The source folder is still `stressless-switcher/`.

---

## AEM, test site and market navigation (IMG first)

**Status:** built and in use for IMG (Dec 2026): AEM ↔ test site jump (`Alt+Shift+J` and the popup's "Open this page on" buttons), editor ↔ preview, language master ↔ live copies, and market switching on the site and in AEM. Stressless has live-site market switching only. Brand data and URL logic are in `stressless-switcher/sites.js`. Stressless AEM work starts later in 2027 (its site moves to AEM in July 2027).

Settled: errors from the keyboard shortcut show as a red "!" badge with the reason as its tooltip; the extension is renamed "Site Switcher"; IMG `global` is treated as a market (as the bookmarklet did); one English language master per brand covers every English market.

### Still open

- **Homepages:** a test-site homepage such as `/en-gb/` maps to `/content/imgcomfort/en-gb.html` in AEM. Check that's where AEM keeps it.
- **Market format in AEM paths:** the code only handles one segment (`en-gb` / `en_gb`). Confirm AEM never uses two (`/gb/en/`).
- **IMG `int` market:** the Confluence reference lists `int` as a live copy of the IMG English master and says `/content/imgcomfort/global/` is shared config, not a market. The switcher has `global` but not `int`.
- **Production domains:** IMG goes live in January 2027. Add its live site to `BRANDS` in `sites.js` then; decide whether the test site stays as a second site.
- **Other brands' master folder names** (e.g. Stressless `en-global` vs `en`) aren't confirmed in AEM yet.
- **Right-click menu entry** (optional, needs the `contextMenus` permission): not built.
- Redirects and vanity URLs on the site won't map to a real AEM page; the "couldn't work out" message is fine for now.

### Reference: the original bookmarklet

The logic the extension replaced. Kept for reference:

```javascript
javascript:(()=>{const LIVE='https://www-test.imgcomfort.com';const AUTHOR='author-p221173-e2331669.adobeaemcloud.com';const ED='https://'+AUTHOR+'/ui#/@ekornes/aem/universal-editor/canvas/'+AUTHOR+'/content/imgcomfort';const OK=['global','en-us','en-gb','de-de','en-nz','en-ca','fr-ca','en-au','en-se','en-no','en-dk','ja-jp','th-th'];const bad=()=>alert('Couldn\'t work out the market from this page\'s address.');const u=decodeURIComponent(location.href);if(u.startsWith(LIVE+'/')){const s=location.pathname.split('/').filter(Boolean);if(!OK.includes((s[0]||'').toLowerCase())){bad();return;}window.open(ED+'/'+s.join('/')+'.html','_blank');return;}const i=u.indexOf('/content/imgcomfort/');if(i<0){alert('This isn\'t an IMG page in AEM or on the live site.');return;}const s=u.slice(i+20).split(/[?#]/)[0].replace(/\.html$/,'').split('/').filter(Boolean);if(s[0]==='language-masters'){alert('Language master pages aren\'t on the live site. Open the market version of the page instead (e.g. UK or US).');return;}const loc=(s[0]||'').toLowerCase().replace('_','-');if(!OK.includes(loc)){bad();return;}const url=LIVE+'/'+[loc,...s.slice(1)].join('/');if(/\/ui#|\/editor\.html\//.test(u))window.open(url,'_blank');else location.href=url;})();
```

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
