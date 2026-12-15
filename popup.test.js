// Mock chrome API before requiring popup.js
global.chrome = {
  tabs: { query: jest.fn(), update: jest.fn(), create: jest.fn() },
  storage: { local: { get: jest.fn(), set: jest.fn() } },
};

const { detectLocale, switchUrl, isStressless, LOCALES, LOCALE_MAP } = require('./stressless-switcher/popup');

// ── isStressless ──────────────────────────────────────────────────────────────

describe('isStressless', () => {
  test('matches stressless.com', () => {
    expect(isStressless('https://www.stressless.com/en/')).toBe(true);
  });
  test('matches shop.stressless.com', () => {
    expect(isStressless('https://shop.stressless.com/en-gb/')).toBe(true);
  });
  test('does not match unrelated domain', () => {
    expect(isStressless('https://www.google.com')).toBe(false);
  });
  test('does not match stressless in path of wrong domain', () => {
    expect(isStressless('https://example.com/stressless')).toBe(false);
  });
});

// ── detectLocale ──────────────────────────────────────────────────────────────

describe('detectLocale', () => {
  test('detects simple locale', () => {
    expect(detectLocale('https://www.stressless.com/en/')).toBe('en');
  });
  test('detects compound locale', () => {
    expect(detectLocale('https://www.stressless.com/en-gb/sofas')).toBe('en-gb');
  });
  test('detects global', () => {
    expect(detectLocale('https://www.stressless.com/global/')).toBe('global');
  });
  test('returns null when no locale segment', () => {
    expect(detectLocale('https://www.stressless.com/')).toBeNull();
  });
  test('returns null for unrelated URL', () => {
    expect(detectLocale('https://www.google.com/en/')).toBeNull();
  });
  test('detects all defined locales', () => {
    for (const locale of LOCALES) {
      const url = `https://www.stressless.com/${locale.code}/some-page`;
      expect(detectLocale(url)).toBe(locale.code);
    }
  });
});

// ── switchUrl ─────────────────────────────────────────────────────────────────

describe('switchUrl', () => {
  test('replaces existing locale segment', () => {
    expect(switchUrl('https://www.stressless.com/en/sofas', 'de-de'))
      .toBe('https://www.stressless.com/de-de/sofas');
  });
  test('replaces locale at root with trailing slash', () => {
    expect(switchUrl('https://www.stressless.com/en/', 'fr-fr'))
      .toBe('https://www.stressless.com/fr-fr/');
  });
  test('replaces compound locale with simple one', () => {
    expect(switchUrl('https://www.stressless.com/en-gb/chairs', 'en'))
      .toBe('https://www.stressless.com/en/chairs');
  });
  test('replaces global with a locale', () => {
    expect(switchUrl('https://www.stressless.com/global/page', 'nb-no'))
      .toBe('https://www.stressless.com/nb-no/page');
  });
  test('injects locale when no locale segment present', () => {
    const result = switchUrl('https://www.stressless.com/some-page', 'en-au');
    expect(result).toBe('https://www.stressless.com/en-au/some-page');
  });
  test('preserves query string', () => {
    expect(switchUrl('https://www.stressless.com/en/?ref=nav', 'de-de'))
      .toBe('https://www.stressless.com/de-de/?ref=nav');
  });
  test('replaces locale when query string has no preceding slash', () => {
    expect(switchUrl('https://www.stressless.com/en-gb?redir=1', 'de-de'))
      .toBe('https://www.stressless.com/de-de/?redir=1');
  });
  test('replaces locale when hash has no preceding slash', () => {
    expect(switchUrl('https://www.stressless.com/en-gb#section', 'de-de'))
      .toBe('https://www.stressless.com/de-de/#section');
  });
  test('handles shop subdomain', () => {
    expect(switchUrl('https://shop.stressless.com/en-gb/cart', 'fr-fr'))
      .toBe('https://shop.stressless.com/fr-fr/cart');
  });
});

// ── navigateTo URL logic ──────────────────────────────────────────────────────

describe('navigateTo URL logic', () => {
  test('uses switchUrl when on stressless', () => {
    const url = 'https://www.stressless.com/en/sofas';
    const result = isStressless(url) ? switchUrl(url, 'de-de') : `https://www.stressless.com/de-de/`;
    expect(result).toBe('https://www.stressless.com/de-de/sofas');
  });
  test('uses homepage when not on stressless', () => {
    const url = 'https://www.google.com';
    const result = isStressless(url) ? switchUrl(url, 'de-de') : `https://www.stressless.com/de-de/`;
    expect(result).toBe('https://www.stressless.com/de-de/');
  });
});

// ── LOCALE_MAP completeness ───────────────────────────────────────────────────

describe('LOCALE_MAP', () => {
  test('every locale in LOCALES is in LOCALE_MAP', () => {
    for (const locale of LOCALES) {
      expect(LOCALE_MAP[locale.code]).toEqual(locale);
    }
  });
  test('no duplicate locale codes', () => {
    const codes = LOCALES.map(l => l.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

// ── Popup helpers: "Open this page on" buttons ───────────────────────────────

const { buildPlaces, brandAvailable, plainGroup, pagePath } = require('./stressless-switcher/popup');
const Sites = require('./stressless-switcher/sites');

const AUTH = 'author-p221173-e2331669.adobeaemcloud.com';
const IMG_TEST = 'https://www-test.imgcomfort.com/en-gb/img-home/services/find-a-store';
const IMG_EDITOR = `https://${AUTH}/ui#/@ekornes/aem/universal-editor/canvas/${AUTH}/content/imgcomfort/en-gb/img-home/services/find-a-store.html`;
const IMG_PREVIEW = `https://${AUTH}/content/imgcomfort/en-gb/img-home/services/find-a-store.html`;
const IMG_MASTER = `https://${AUTH}/ui#/@ekornes/aem/universal-editor/canvas/${AUTH}/content/imgcomfort/language-masters/en/img-home/services/find-a-store.html`;

function places(url) {
  return Object.fromEntries(buildPlaces(Sites.getPageContext(url), url).map(p => [p.id, p]));
}

describe('buildPlaces', () => {
  test('IMG test site: here on test, editor and preview open in a new tab, live not yet', () => {
    const p = places(IMG_TEST);
    expect(p.test.state).toBe('current');
    expect(p['aem-editor']).toMatchObject({ state: 'ready', url: IMG_EDITOR, newTab: true });
    expect(p['aem-preview']).toMatchObject({ state: 'ready', url: IMG_PREVIEW, newTab: true });
    expect(p.live.state).toBe('off');
  });
  test('IMG editor: test site in a new tab, preview in the same tab', () => {
    const p = places(IMG_EDITOR);
    expect(p['aem-editor'].state).toBe('current');
    expect(p.test).toMatchObject({ state: 'ready', url: IMG_TEST, newTab: true });
    expect(p['aem-preview']).toMatchObject({ state: 'ready', url: IMG_PREVIEW, newTab: false });
  });
  test('IMG preview: test site and editor in the same tab', () => {
    const p = places(IMG_PREVIEW);
    expect(p['aem-preview'].state).toBe('current');
    expect(p.test).toMatchObject({ state: 'ready', url: IMG_TEST, newTab: false });
    expect(p['aem-editor']).toMatchObject({ state: 'ready', url: IMG_EDITOR });
  });
  test('language master: test site is off with the master message', () => {
    const p = places(IMG_MASTER);
    expect(p.test.state).toBe('off');
    expect(p.test.tip).toBe(Sites.MSG.master);
    expect(p['aem-preview'].state).toBe('ready');
  });
  test('Stressless live: AEM places are off, no test site', () => {
    const p = places('https://www.stressless.com/en-gb/recliners');
    expect(p.live.state).toBe('current');
    expect(p.test.state).toBe('off');
    expect(p['aem-editor'].state).toBe('off');
    expect(p['aem-preview'].state).toBe('off');
  });
});

describe('popup helpers', () => {
  test('brandAvailable: brands with a site, or the brand of the current page', () => {
    expect(brandAvailable(Sites.getBrand('img'), null)).toBe(true);
    expect(brandAvailable(Sites.getBrand('stressless'), null)).toBe(true);
    expect(brandAvailable(Sites.getBrand('svane'), null)).toBe(false);
    expect(brandAvailable(Sites.getBrand('svane'), { brand: { id: 'svane' } })).toBe(true);
  });
  test('plainGroup drops the leading emoji', () => {
    expect(plainGroup('🌍 English')).toBe('English');
    expect(plainGroup('🇩🇪 German')).toBe('German');
    expect(plainGroup('Europe')).toBe('Europe');
  });
  test('pagePath shows the path after the market', () => {
    expect(pagePath(IMG_TEST)).toBe('/img-home/services/find-a-store');
    expect(pagePath(IMG_EDITOR)).toBe('/img-home/services/find-a-store');
    expect(pagePath('https://www-test.imgcomfort.com/en-gb/')).toBe('/');
  });
});

describe('language master homepage', () => {
  const HOME = `https://${AUTH}/ui#/@ekornes/aem/universal-editor/canvas/${AUTH}/content/imgcomfort/language-masters/en.html`;
  test('IMG English master (en) lists its live copies, each opening the same page', () => {
    const c = Sites.getPageContext(HOME);
    expect(c).toMatchObject({ isLanguageMaster: true, master: 'en' });
    const copies = c.actions.filter(a => a.id === 'open-live-copy');
    expect(copies.map(a => a.market)).toEqual(expect.arrayContaining(['global', 'en-us', 'en-gb', 'en-au']));
    expect(copies.find(a => a.market === 'en-gb').url).toBe(HOME.replace('language-masters/en.html', 'en-gb.html'));
  });
  test('a live copy homepage goes back to the master', () => {
    const gb = HOME.replace('language-masters/en.html', 'en-gb.html');
    expect(Sites.toLanguageMaster(gb)).toBe(HOME);
  });
});
