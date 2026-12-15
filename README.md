# Site Switcher

A Microsoft Edge (and Chrome) extension for Ekornes websites. Open it on a page and it shows:

- **Where you are:** brand, market and whether you're on the live site, the test site, the AEM editor or AEM preview.
- **Open this page on:** one click to the same page on the live site, test site, AEM preview or AEM editor.
- **Language masters:** jump from a market page to its language master in AEM, or from a master to any of its market copies.
- **Switch market:** pick another country and stay where you are (test site stays test site, editor stays editor).

![The popup on the IMG test site](docs/images/popup.png)

Works today on **IMG** (test site `www-test.imgcomfort.com` and AEM) and **Stressless** (market switching on `stressless.com`). The other Ekornes brands are listed as "Coming soon".

## Installing (Edge)

The extension isn't in the Edge store, so it's installed from a folder. It takes two minutes.

1. **Get the folder.** Ask Charlie for the `stressless-switcher` folder (or download this repository as a ZIP and unzip it). Put it somewhere permanent, such as `Documents\Site Switcher`, because Edge loads it from there every time.
2. **Open extensions.** Type `edge://extensions` in the address bar and press Enter.
3. **Turn on Developer mode.** Use the toggle in the left-hand menu (or at the bottom left).
4. **Load it.** Click **Load unpacked** and choose the `stressless-switcher` folder (the one containing `manifest.json`).
5. **Pin it.** Click the puzzle-piece icon in the toolbar and click the eye/pin icon next to **Stressless Locale Switcher**, so the blue globe icon stays in your toolbar.

Edge may show a "Turn off extensions in developer mode" warning when it starts. Click away from it; the extension keeps working.

### Updating

Replace the folder's contents with the new version (or `git pull` if you use Git). Then open the switcher, click the **sliders icon** at the top right, and click **Reload extension**.

## Using it

| Action | How |
|---|---|
| Open the switcher | Click the globe icon, or `Alt + Shift + L` |
| Jump between AEM and the site | `Alt + Shift + J` (no popup needed) |
| Search markets | Just start typing a country name or code |
| Move through results | `↑` `↓`, or `Tab` / `Shift+Tab` while searching |
| Go to a market | `Enter`, or click it |
| Go to a favourite | `1`–`9` (when the search box is empty) |
| Go to a search result | `1`–`9` (while typing: picks the Nth result) |
| Close | `Esc` |

**Favourites:** click the ☆ next to a market to add it. Favourites appear as numbered chips above the list. To reorder or remove them, click the sliders icon at the top right.

**Changing shortcuts:** sliders icon → **Change shortcuts**, or go to `edge://extensions/shortcuts`. There's also an optional system-wide shortcut ("Open … (Global)") with no key set by default; set a key there and choose **Global** to use it from outside Edge.

## For developers

See [CLAUDE.md](CLAUDE.md) for how the code is organised. Run the tests with `npm install` then `npm test`. The icon's source is `stressless-switcher/icons/icon.svg`.

Publishing to the Edge Add-ons store is set up ([docs/PUBLISHING.md](docs/PUBLISHING.md)) but not in use: it needs a Partner Center business account.
