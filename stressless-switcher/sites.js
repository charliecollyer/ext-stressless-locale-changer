// Brand settings and pure URL logic. No DOM, no chrome.* calls.
// Shared by popup.js (<script> tag), background.js (importScripts) and Jest (require).
// Adding a brand, market or domain means editing the data below, not the functions.
(function (root) {
  'use strict';

  // ── Market names, shared by all brands ──
  const M = {
    'global': ['🌐 Global', 'Global'],
    'int':    ['🌐 Global', 'International'],
    'en':     ['🌍 English', 'English'],
    'en-us':  ['🌍 English', 'United States'],
    'en-gb':  ['🌍 English', 'United Kingdom'],
    'en-au':  ['🌍 English', 'Australia'],
    'en-ca':  ['🌍 English', 'Canada'],
    'en-nz':  ['🌍 English', 'New Zealand'],
    'en-ie':  ['🌍 English', 'Ireland'],
    'en-hk':  ['🌍 English', 'Hong Kong'],
    'en-sg':  ['🌍 English', 'Singapore'],
    'en-tt':  ['🌍 English', 'Trinidad & Tobago'],
    'en-se':  ['🌍 Nordics', 'Sweden (English)'],
    'en-no':  ['🌍 Nordics', 'Norway (English)'],
    'en-dk':  ['🌍 Nordics', 'Denmark (English)'],
    'de-de':  ['🇩🇪 German', 'Germany'],
    'de-at':  ['🇩🇪 German', 'Austria'],
    'de-ch':  ['🇩🇪 German', 'Switzerland'],
    'fr-fr':  ['🇫🇷 French', 'France'],
    'fr-ca':  ['🇫🇷 French', 'Canada'],
    'fr-be':  ['🇫🇷 French', 'Belgium'],
    'fr-ch':  ['🇫🇷 French', 'Switzerland'],
    'es-es':  ['🇪🇸 Spanish', 'Spain'],
    'es-mx':  ['🇪🇸 Spanish', 'Mexico'],
    'it-it':  ['🌐 Other', 'Italy'],
    'nl-nl':  ['🌐 Other', 'Netherlands'],
    'nl-be':  ['🌐 Other', 'Belgium – Flemish'],
    'pt-br':  ['🌐 Other', 'Brazil'],
    'nb-no':  ['🌍 Nordics', 'Norway'],
    'sv-se':  ['🌍 Nordics', 'Sweden'],
    'fi-fi':  ['🌍 Nordics', 'Finland'],
    'da-dk':  ['🌍 Nordics', 'Denmark'],
    'ja-jp':  ['🌏 APAC', 'Japan'],
    'ko-kr':  ['🌏 APAC', 'South Korea'],
    'zh-tw':  ['🌏 APAC', 'Taiwan'],
    'th-th':  ['🌏 APAC', 'Thailand'],
    'tr-tr':  ['🌏 APAC', 'Turkey'],
  };
  function markets(codes) {
    return codes.map(code => {
      const [group, name] = M[code] || ['🌐 Other', code];
      return { group, code, name };
    });
  }

  // One shared AEM as a Cloud Service author for all brands (confirm per brand when they move).
  const AUTHOR_HOST = 'author-p221173-e2331669.adobeaemcloud.com';
  const UE_TENANT = '@ekornes/aem';

  // sites: the public sites for a brand. env is 'live' or 'test'. onAem: the site is served from
  // AEM, so its paths map 1:1 to /content/<root>/... (false while still on Sitecore/WordPress).
  // languageMasters: master folder name → the market live copies rolled out from it
  // (source: Confluence AEM space, "Language masters, language copies and rollout").
  const BRANDS = [
    {
      id: 'img', name: 'IMG',
      sites: [{ env: 'test', origin: 'https://www-test.imgcomfort.com', onAem: true }],
      aem: { contentRoot: 'imgcomfort', languageMasters: {
        // One English master for every English market (no separate US master).
        'en-global': ['global', 'en-us', 'en-gb', 'en-nz', 'en-ca', 'en-au', 'en-se', 'en-no', 'en-dk'],
        'de': ['de-de'], 'fr': ['fr-ca'], 'ja': ['ja-jp'], 'th': ['th-th'],
      } },
      locales: markets(['global', 'en-us', 'en-gb', 'en-au', 'en-ca', 'en-nz',
        'en-se', 'en-no', 'en-dk', 'de-de', 'fr-ca', 'ja-jp', 'th-th']),
    },
    {
      id: 'stressless', name: 'Stressless',
      // Live site is still Sitecore (moves to AEM July 2027). The live site uses 'en' for the US.
      sites: [{ env: 'live', origin: 'https://www.stressless.com', hostPattern: /(^|\.)stressless\.com$/, onAem: false }],
      aem: { contentRoot: 'stressless', languageMasters: {
        'en-global': ['global', 'en-us', 'en-ca', 'en-gb', 'en-au', 'en-nz', 'en-ie', 'en-hk', 'en-sg', 'en-tt'],
        'da': ['da-dk'], 'nl': ['nl-be', 'nl-nl'], 'fi': ['fi-fi'],
        'fr': ['fr-fr', 'fr-be', 'fr-ca'], 'de': ['de-de', 'de-at', 'de-ch'], 'it': ['it-it'],
        'ja': ['ja-jp'], 'ko': ['ko-kr'], 'nb': ['nb-no'], 'pt': ['pt-br'], 'es': ['es-es', 'es-mx'],
        'sv': ['sv-se'], 'th': ['th-th'], 'tr': ['tr-tr'],
      } },
      locales: markets(['global', 'en', 'en-au', 'en-ca', 'en-gb', 'en-hk', 'en-ie', 'en-nz', 'en-sg',
        'en-tt', 'de-de', 'de-at', 'de-ch', 'fr-fr', 'fr-ca', 'fr-be', 'fr-ch', 'es-es', 'es-mx',
        'it-it', 'nl-nl', 'nl-be', 'pt-br', 'nb-no', 'sv-se', 'fi-fi', 'da-dk', 'ja-jp', 'ko-kr',
        'zh-tw', 'th-th', 'tr-tr']).map(l => l.code === 'en' ? { ...l, name: 'United States' } : l),
    },
    {
      id: 'norwegian', name: 'Norwegian Comfort', sites: [],
      aem: { contentRoot: 'norwegian', languageMasters: { 'en': ['en-us'], 'zh': ['zh-tw'] } },
      locales: markets(['en-us', 'zh-tw']),
    },
    {
      id: 'galaxy', name: 'Galaxy', sites: [],
      aem: { contentRoot: 'galaxy', languageMasters: { 'en': [], 'ja': ['ja-jp'] } },
      locales: markets(['ja-jp']),
    },
    {
      id: 'svane', name: 'Svane', sites: [],
      aem: { contentRoot: 'svane', languageMasters: { 'en': ['en'], 'nb': ['nb-no'], 'de': ['de-de'] } },
      locales: markets(['en', 'nb-no', 'de-de']),
    },
    {
      id: 'corporate', name: 'Ekornes Corporate', sites: [],
      aem: { contentRoot: 'corporate', languageMasters: { 'en': ['en'], 'nb': ['nb-no'] } },
      locales: markets(['en', 'nb-no']),
    },
    {
      id: 'eis', name: 'Ekornes Interior Solutions', sites: [],
      aem: { contentRoot: 'eis', languageMasters: { 'en': ['en'], 'nb': ['nb-no'] } },
      locales: markets(['en', 'nb-no']),
    },
  ];

  const MSG = {
    master: "Language master pages aren't on the live site. Open the market version of the page instead (e.g. UK or US).",
    market: "Couldn't work out the market from this page's address.",
    noSite: brand => `${brand.name} doesn't have a test or live site set up yet.`,
    notOnAem: brand => `The ${brand.name} live site isn't on AEM yet, so its pages don't map to AEM pages.`,
  };

  // ── Helpers ──
  function getBrand(id) { return BRANDS.find(b => b.id === id) || null; }
  function hasMarket(brand, code) { return brand.locales.some(l => l.code === code); }
  // Markets that exist in AEM: every live copy of every language master.
  function aemMarkets(brand) {
    const codes = [...new Set(Object.values(brand.aem.languageMasters).flat())];
    return markets(codes);
  }
  function hasAemMarket(brand, code) { return aemMarkets(brand).some(l => l.code === code); }
  function safeDecode(s) { try { return decodeURIComponent(s); } catch { return s; } }
  function siteHostMatches(site, host) {
    return site.hostPattern ? site.hostPattern.test(host) : new URL(site.origin).hostname === host;
  }
  function primarySite(brand) { return brand.sites[0] || null; }
  function editorUrl(path) {
    return `https://${AUTHOR_HOST}/ui#/${UE_TENANT}/universal-editor/canvas/${AUTHOR_HOST}${path}.html`;
  }
  function masterOf(brand, market) {
    for (const [lang, copies] of Object.entries(brand.aem.languageMasters)) {
      if (copies.includes(market)) return lang;
    }
    return null;
  }
  function findMasterKey(brand, seg) {
    return Object.keys(brand.aem.languageMasters).find(k => k.toLowerCase() === (seg || '').toLowerCase()) || null;
  }
  function liveLabel(site) { return site.env === 'test' ? 'Open on test site' : 'Open live page'; }

  // ── Parse any URL into what the extension knows about it, or null ──
  function parseUrl(url) {
    if (!url) return null;
    let u;
    try { u = new URL(url); } catch { return null; }

    // Public site
    for (const brand of BRANDS) {
      for (const site of brand.sites) {
        if (!siteHostMatches(site, u.hostname)) continue;
        const segs = u.pathname.split('/').filter(Boolean);
        const first = (segs[0] || '').toLowerCase();
        const market = hasMarket(brand, first) ? first : null;
        return { brand, site, env: site.env, market, path: market ? segs.slice(1) : segs,
          isLanguageMaster: false, master: null };
      }
    }

    // AEM author (editor or preview): find /content/<root>/ anywhere, hash included
    const decoded = safeDecode(url);
    for (const brand of BRANDS) {
      const marker = `/content/${brand.aem.contentRoot}/`;
      const i = decoded.indexOf(marker);
      if (i < 0) continue;
      const env = /\/ui#|\/editor\.html\//.test(decoded) ? 'aem-editor' : 'aem-preview';
      const segs = decoded.slice(i + marker.length).split(/[?#]/)[0].replace(/\.html$/, '')
        .split('/').filter(Boolean);
      if (segs[0] === 'language-masters') {
        const master = findMasterKey(brand, segs[1]) || segs[1] || null;
        return { brand, site: null, env, market: null, path: segs.slice(2),
          isLanguageMaster: true, master };
      }
      const norm = (segs[0] || '').toLowerCase().replace(/_/g, '-');
      const market = hasAemMarket(brand, norm) ? norm : null;
      return { brand, site: null, env, market, path: segs.slice(1),
        isLanguageMaster: false, master: market ? masterOf(brand, market) : null };
    }
    return null;
  }

  // ── AEM → public site ──
  function aemToLive(url) {
    const p = parseUrl(url);
    if (!p || !p.env.startsWith('aem')) return { error: MSG.market };
    if (p.isLanguageMaster) return { error: MSG.master };
    if (!p.market) return { error: MSG.market };
    const site = primarySite(p.brand);
    if (!site) return { error: MSG.noSite(p.brand) };
    if (!site.onAem) return { error: MSG.notOnAem(p.brand) };
    return { url: site.origin + '/' + [p.market, ...p.path].join('/'), newTab: p.env === 'aem-editor' };
  }

  // ── Public site → AEM Universal Editor ──
  function liveToAem(url) {
    const p = parseUrl(url);
    if (!p || !p.site) return { error: MSG.market };
    if (!p.site.onAem) return { error: MSG.notOnAem(p.brand) };
    if (!p.market) return { error: MSG.market };
    const path = `/content/${p.brand.aem.contentRoot}/` + [p.market, ...p.path].join('/');
    return { url: editorUrl(path), newTab: true };
  }

  // Replace the top of an AEM content path (market, or language-masters/<lang>) in place,
  // keeping the URL's form (editor, old editor, preview).
  function replaceAemTop(url, brand, newTop) {
    const re = new RegExp(`(/content/${brand.aem.contentRoot}/)(language-masters/[^/?#.]+|[^/?#.]+)`);
    if (re.test(url)) return url.replace(re, (_, pre) => pre + newTop);
    const decoded = safeDecode(url);
    return re.test(decoded) ? decoded.replace(re, (_, pre) => pre + newTop) : null;
  }

  // ── Switch market on a public site or in AEM. Returns the new URL, or null. ──
  function switchMarket(url, code) {
    const p = parseUrl(url);
    if (!p) return null;
    if (p.site) {
      if (!hasMarket(p.brand, code)) return null;
      const codes = p.brand.locales.map(l => l.code).join('|');
      const re = new RegExp(`^(https?://[^/?#]+/)(${codes})(?:/|(?=[?#]|$))`, 'i');
      if (re.test(url)) return url.replace(re, (_, pre) => pre + code + '/');
      return url.replace(/^(https?:\/\/[^/?#]+)\/?/, `$1/${code}/`);
    }
    if (!hasAemMarket(p.brand, code)) return null;
    return replaceAemTop(url, p.brand, code);
  }

  // ── AEM: live copy → its language master, and master → a live copy ──
  function toLanguageMaster(url) {
    const p = parseUrl(url);
    if (!p || !p.env.startsWith('aem') || p.isLanguageMaster || !p.master) return null;
    return replaceAemTop(url, p.brand, 'language-masters/' + p.master);
  }
  function toLiveCopy(url, code) {
    const p = parseUrl(url);
    if (!p || !p.isLanguageMaster) return null;
    const copies = p.brand.aem.languageMasters[p.master] || [];
    if (!copies.includes(code)) return null;
    return replaceAemTop(url, p.brand, code);
  }

  // ── AEM: same page in the Universal Editor or in preview. Returns the URL, or null. ──
  function toAemView(url, view) {
    const p = parseUrl(url);
    if (!p || !p.env.startsWith('aem') || (view !== 'editor' && view !== 'preview')) return null;
    const decoded = safeDecode(url);
    const marker = `/content/${p.brand.aem.contentRoot}/`;
    const path = decoded.slice(decoded.indexOf(marker)).split(/[?#]/)[0].replace(/\.html$/, '');
    return view === 'editor' ? editorUrl(path) : `https://${AUTHOR_HOST}${path}.html`;
  }

  // ── Everything a popup needs to render for the current page, or null ──
  function getPageContext(url) {
    const p = parseUrl(url);
    if (!p) return null;
    const { brand } = p;
    const site = primarySite(brand);
    const actions = [];
    const isAem = p.env.startsWith('aem');

    if (isAem) {
      const r = aemToLive(url);
      actions.push({ id: 'open-live', label: site ? liveLabel(site) : 'Open live page', ...r });
      if (p.isLanguageMaster) {
        for (const code of brand.aem.languageMasters[p.master] || []) {
          actions.push({ id: 'open-live-copy', market: code, label: `Open ${code} live copy`, url: toLiveCopy(url, code), newTab: false });
        }
      } else if (p.master) {
        actions.push({ id: 'open-master', label: `Open language master (${p.master})`, url: toLanguageMaster(url), newTab: false });
      } else {
        actions.push({ id: 'open-master', label: 'Open language master', error: MSG.market });
      }
    } else {
      actions.push({ id: 'open-aem', label: 'Open in AEM', ...liveToAem(url) });
    }

    return {
      brand: { id: brand.id, name: brand.name },
      env: p.env,
      market: p.market,
      isLanguageMaster: p.isLanguageMaster,
      master: p.master,
      liveCopies: p.isLanguageMaster ? (brand.aem.languageMasters[p.master] || []) : [],
      markets: isAem ? aemMarkets(brand) : brand.locales,
      actions,
    };
  }

  // Homepage on a brand's public site, for when the current tab isn't on that brand.
  function homeUrl(brandId, code) {
    const brand = getBrand(brandId);
    const site = brand && primarySite(brand);
    return site ? `${site.origin}/${code}/` : null;
  }

  const api = { BRANDS, AUTHOR_HOST, MSG, getBrand, aemMarkets, parseUrl, aemToLive, liveToAem, switchMarket,
    toLanguageMaster, toLiveCopy, toAemView, getPageContext, homeUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sites = api;
})(typeof self !== 'undefined' ? self : this);
