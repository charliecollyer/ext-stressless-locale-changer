const S = require('./stressless-switcher/sites');

const HOST = 'author-p221173-e2331669.adobeaemcloud.com';
const EDITOR = `https://${HOST}/ui#/@ekornes/aem/universal-editor/canvas/${HOST}/content/imgcomfort/en-gb/img-home/services/find-a-store.html`;
const PREVIEW = `https://${HOST}/content/imgcomfort/en-gb/img-home/services/find-a-store.html`;
const OLD_EDITOR = `https://${HOST}/editor.html/content/imgcomfort/en-gb/img-home/services/find-a-store.html`;
const LIVE = 'https://www-test.imgcomfort.com/en-gb/img-home/services/find-a-store';
const MASTER_PREVIEW = `https://${HOST}/content/imgcomfort/language-masters/en-global/img-home/services/find-a-store.html`;

describe('brand data', () => {
  test('every brand has unique market codes', () => {
    for (const b of S.BRANDS) {
      const codes = b.locales.map(l => l.code);
      expect(new Set(codes).size).toBe(codes.length);
    }
  });
  test('every live copy belongs to exactly one language master', () => {
    for (const b of S.BRANDS) {
      const all = Object.values(b.aem.languageMasters).flat();
      expect(new Set(all).size).toBe(all.length);
    }
  });
  test('includes all seven brand properties', () => {
    expect(S.BRANDS.map(b => b.id).sort())
      .toEqual(['corporate', 'eis', 'galaxy', 'img', 'norwegian', 'stressless', 'svane']);
  });
});

describe('aemToLive', () => {
  test('Universal Editor opens test site in a new tab', () => {
    expect(S.aemToLive(EDITOR)).toEqual({ url: LIVE, newTab: true });
  });
  test('old editor.html view opens in a new tab', () => {
    expect(S.aemToLive(OLD_EDITOR)).toEqual({ url: LIVE, newTab: true });
  });
  test('preview loads in the same tab', () => {
    expect(S.aemToLive(PREVIEW)).toEqual({ url: LIVE, newTab: false });
  });
  test('URL-encoded hash is decoded', () => {
    const enc = `https://${HOST}/ui#/@ekornes/aem/universal-editor/canvas/${HOST}${encodeURIComponent('/content/imgcomfort/en-gb/a.html')}`;
    expect(S.aemToLive(enc).url).toBe('https://www-test.imgcomfort.com/en-gb/a');
  });
  test('underscore and upper-case market is normalised', () => {
    expect(S.aemToLive(`https://${HOST}/content/imgcomfort/en_GB/a.html`).url)
      .toBe('https://www-test.imgcomfort.com/en-gb/a');
  });
  test('global is treated as a market', () => {
    expect(S.aemToLive(`https://${HOST}/content/imgcomfort/global/a.html?x=1`).url)
      .toBe('https://www-test.imgcomfort.com/global/a');
  });
  test('language master gives the master message', () => {
    expect(S.aemToLive(MASTER_PREVIEW)).toEqual({ error: S.MSG.master });
  });
  test('unknown market gives the market message', () => {
    expect(S.aemToLive(`https://${HOST}/content/imgcomfort/xx-yy/a.html`)).toEqual({ error: S.MSG.market });
  });
  test('brand without a site gives a clear message', () => {
    expect(S.aemToLive(`https://${HOST}/content/svane/nb-no/a.html`).error).toMatch(/Svane/);
  });
  test('Stressless (not on AEM yet) gives a clear message', () => {
    expect(S.aemToLive(`https://${HOST}/content/stressless/en-us/a.html`).error).toMatch(/isn't on AEM yet/);
  });
});

describe('liveToAem', () => {
  test('test site opens the Universal Editor in a new tab', () => {
    expect(S.liveToAem(LIVE)).toEqual({ url: EDITOR, newTab: true });
  });
  test('drops query, hash and trailing slash', () => {
    expect(S.liveToAem(LIVE + '/?a=1#b').url).toBe(EDITOR);
  });
  test('unknown market gives the market message', () => {
    expect(S.liveToAem('https://www-test.imgcomfort.com/foo/bar')).toEqual({ error: S.MSG.market });
  });
  test('Stressless live site is not mapped', () => {
    expect(S.liveToAem('https://www.stressless.com/en-gb/sofas').error).toMatch(/isn't on AEM yet/);
  });
  test('round trips: live → editor → live and editor → live → editor', () => {
    expect(S.aemToLive(S.liveToAem(LIVE).url).url).toBe(LIVE);
    expect(S.liveToAem(S.aemToLive(EDITOR).url).url).toBe(EDITOR);
  });
});

describe('switchMarket', () => {
  test('switches market on the IMG test site', () => {
    expect(S.switchMarket(LIVE, 'de-de')).toBe('https://www-test.imgcomfort.com/de-de/img-home/services/find-a-store');
  });
  test('inserts market when the test site has none', () => {
    expect(S.switchMarket('https://www-test.imgcomfort.com/', 'en-us')).toBe('https://www-test.imgcomfort.com/en-us/');
  });
  test('rejects a market the brand does not have', () => {
    expect(S.switchMarket(LIVE, 'ko-kr')).toBeNull();
  });
  test('switches market inside the Universal Editor', () => {
    expect(S.switchMarket(EDITOR, 'ja-jp')).toBe(EDITOR.replace('/en-gb/', '/ja-jp/'));
  });
  test('switches market in preview', () => {
    expect(S.switchMarket(PREVIEW, 'en-us')).toBe(PREVIEW.replace('/en-gb/', '/en-us/'));
  });
  test('switches from a language master to a market', () => {
    expect(S.switchMarket(MASTER_PREVIEW, 'en-au')).toBe(PREVIEW.replace('/en-gb/', '/en-au/'));
  });
  test('switches an AEM homepage', () => {
    expect(S.switchMarket(`https://${HOST}/content/imgcomfort/en-gb.html`, 'de-de'))
      .toBe(`https://${HOST}/content/imgcomfort/de-de.html`);
  });
  test('Stressless live site still works', () => {
    expect(S.switchMarket('https://www.stressless.com/en-gb#x', 'de-de')).toBe('https://www.stressless.com/de-de/#x');
  });
});

describe('language masters', () => {
  test('live copy → its master', () => {
    expect(S.toLanguageMaster(PREVIEW)).toBe(MASTER_PREVIEW);
  });
  test('en-us shares the one English master', () => {
    expect(S.toLanguageMaster(EDITOR.replace('/en-gb/', '/en-us/')))
      .toBe(EDITOR.replace('/en-gb/', '/language-masters/en-global/'));
  });
  test('master → one of its live copies', () => {
    expect(S.toLiveCopy(MASTER_PREVIEW, 'en-nz')).toBe(PREVIEW.replace('/en-gb/', '/en-nz/'));
  });
  test('master → a market it does not feed is refused', () => {
    expect(S.toLiveCopy(MASTER_PREVIEW, 'de-de')).toBeNull();
  });
  test('works for other brands', () => {
    expect(S.toLanguageMaster(`https://${HOST}/content/svane/nb-no/a.html`))
      .toBe(`https://${HOST}/content/svane/language-masters/nb/a.html`);
  });
});

describe('toAemView', () => {
  test('editor → preview and back', () => {
    expect(S.toAemView(EDITOR, 'preview')).toBe(PREVIEW);
    expect(S.toAemView(PREVIEW, 'editor')).toBe(EDITOR);
  });
  test('old editor.html view → preview', () => {
    expect(S.toAemView(OLD_EDITOR, 'preview')).toBe(PREVIEW);
  });
  test('same view returns the canonical URL', () => {
    expect(S.toAemView(EDITOR, 'editor')).toBe(EDITOR);
  });
  test('keeps language-masters paths', () => {
    const ed = S.toAemView(MASTER_PREVIEW, 'editor');
    expect(ed).toContain('/content/imgcomfort/language-masters/en-global/img-home/services/find-a-store.html');
    expect(S.toAemView(ed, 'preview')).toBe(MASTER_PREVIEW);
  });
  test('homepage', () => {
    const home = `https://${HOST}/content/imgcomfort/en-gb.html`;
    expect(S.toAemView(S.toAemView(home, 'editor'), 'preview')).toBe(home);
  });
  test('null for non-AEM URLs and bad views', () => {
    expect(S.toAemView(LIVE, 'editor')).toBeNull();
    expect(S.toAemView('https://www.google.com/', 'preview')).toBeNull();
    expect(S.toAemView(EDITOR, 'live')).toBeNull();
  });
});

describe('getPageContext', () => {
  test('null for unrelated pages', () => {
    expect(S.getPageContext('https://www.google.com/')).toBeNull();
  });
  test('IMG test site', () => {
    const c = S.getPageContext(LIVE);
    expect(c).toMatchObject({ brand: { id: 'img' }, env: 'test', market: 'en-gb', isLanguageMaster: false });
    expect(c.actions).toEqual([{ id: 'open-aem', label: 'Open in AEM', url: EDITOR, newTab: true }]);
  });
  test('IMG editor live copy', () => {
    const c = S.getPageContext(EDITOR);
    expect(c).toMatchObject({ env: 'aem-editor', market: 'en-gb', master: 'en-global' });
    expect(c.actions.map(a => a.id)).toEqual(['open-live', 'open-master']);
  });
  test('IMG language master lists its live copies', () => {
    const c = S.getPageContext(MASTER_PREVIEW);
    expect(c).toMatchObject({ env: 'aem-preview', isLanguageMaster: true, master: 'en-global' });
    expect(c.liveCopies).toContain('en-au');
    expect(c.actions[0].error).toBe(S.MSG.master);
    expect(c.actions.filter(a => a.id === 'open-live-copy').length).toBe(c.liveCopies.length);
  });
  test('Stressless live site switches markets like before', () => {
    expect(S.switchMarket('https://www.stressless.com/en-gb/sofas', 'nb-no')).toBe('https://www.stressless.com/nb-no/sofas');
  });
  test('Stressless live site has a disabled AEM action', () => {
    const c = S.getPageContext('https://www.stressless.com/en-gb/');
    expect(c.brand.id).toBe('stressless');
    expect(c.actions[0].error).toBeTruthy();
  });
});
