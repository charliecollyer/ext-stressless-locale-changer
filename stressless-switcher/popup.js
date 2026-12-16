// Brand data and URL logic live in sites.js (loaded before this file).
const Sites = (typeof module !== 'undefined' && module.exports) ? require('./sites') : self.Sites;

// Stressless live-site helpers, kept for the existing tests and behaviour.
const LOCALES = Sites.getBrand('stressless').locales;
const LOCALE_CODES = LOCALES.map(l => l.code);
const ALL_SEGMENTS = ['global', ...LOCALE_CODES.filter(c => c !== 'global')];
const LOCALE_RE = new RegExp(`(stressless\\.com\\/)(${ALL_SEGMENTS.join('|')})(?:\\/|(?=[?#]|$))`);
const LOCALE_MAP = Object.fromEntries(LOCALES.map(l => [l.code, l]));

function detectLocale(url) {
  if (!url) return null;
  const m = url.match(LOCALE_RE);
  return m ? m[2] : null;
}
function switchUrl(url, newCode) {
  if (LOCALE_RE.test(url)) return url.replace(LOCALE_RE, (_, prefix) => prefix + newCode + '/');
  return url.replace(/(stressless\.com\/)/, `$1${newCode}/`);
}
function isStressless(url) {
  return /stressless\.com/.test(url);
}

// ── Pure helpers for the popup (tested in popup.test.js) ──

const ENV_LABELS = { 'live': 'Live site', 'test': 'Test site', 'aem-editor': 'AEM editor', 'aem-preview': 'AEM preview' };
const STAY_NOTES = { 'live': 'stays on the live site', 'test': 'stays on the test site', 'aem-editor': 'stays in the editor', 'aem-preview': 'stays in preview' };
const PLACES = [['live', 'Live'], ['test', 'Test site'], ['aem-preview', 'Preview'], ['aem-editor', 'Editor']];

// A brand can be picked when it has a public site, or when you're on one of its AEM pages.
function brandAvailable(brand, ctx) {
  return brand.sites.length > 0 || !!(ctx && ctx.brand.id === brand.id);
}

// Group label without its leading emoji ("🌍 English" → "English").
function plainGroup(group) {
  return group.replace(/^[^\p{L}\p{N}]+/u, '');
}

// The four "Open this page on" buttons for a page context.
// Each: { id, label, state: 'current'|'ready'|'off', sub, url?, newTab?, tip? }
function buildPlaces(ctx, url) {
  const brand = Sites.getBrand(ctx.brand.id);
  const isAem = ctx.env.startsWith('aem');
  const action = id => ctx.actions.find(a => a.id === id) || null;

  return PLACES.map(([id, label]) => {
    if (id === ctx.env) return { id, label, state: 'current', sub: "You're here" };
    let target = null;
    let tip = '';

    if (id === 'live' || id === 'test') {
      const site = brand.sites.find(s => s.env === id);
      if (!site) {
        tip = id === 'live' ? `The ${brand.name} live site isn't in the switcher yet.` : `${brand.name} has no test site in the switcher.`;
      } else if (isAem) {
        const a = action('open-live');
        if (a && a.url && url.length && a.url.startsWith(site.origin)) target = a;
        else tip = (a && a.error) || `Can't open this page on the ${id} site.`;
      } else {
        // From one public site to another (e.g. test → live): same path, other domain.
        try {
          const u = new URL(url);
          target = { url: site.origin + u.pathname + u.search + u.hash, newTab: false };
        } catch { tip = "Couldn't read this page's address."; }
      }
    } else {
      const view = id === 'aem-editor' ? 'editor' : 'preview';
      if (isAem) {
        const u = Sites.toAemView ? Sites.toAemView(url, view) : null;
        if (u) target = { url: u, newTab: false };
        else tip = "Couldn't work out this page in AEM.";
      } else {
        const a = action('open-aem');
        if (a && a.url) {
          const u = view === 'editor' ? a.url : (Sites.toAemView ? Sites.toAemView(a.url, 'preview') : null);
          if (u) target = { url: u, newTab: true };
          else tip = "Couldn't work out this page in AEM.";
        } else {
          tip = (a && a.error) || "This page isn't in AEM yet.";
        }
      }
    }

    if (target) return { id, label, state: 'ready', sub: target.newTab ? 'New tab' : 'Same tab', url: target.url, newTab: !!target.newTab };
    return { id, label, state: 'off', sub: id === 'live' && !brand.sites.some(s => s.env === 'live') ? 'Not yet' : 'Not here', tip };
  });
}

// Page path after the market, for the page card ("/img-home/services/find-a-store").
function pagePath(url) {
  const p = Sites.parseUrl(url);
  return p && p.path && p.path.length ? '/' + p.path.join('/') : '/';
}

// ── Chrome glue ──

// When opened as a standalone fallback window, background.js passes the
// original tab's URL and ID as query params so we target the right tab.
const _p = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const _paramTabUrl = _p.get('tabUrl') || '';
const _paramTabId = _p.get('tabId') ? Number(_p.get('tabId')) : null;
const _paramWinId = _p.get('windowId') ? Number(_p.get('windowId')) : null;

function resolveActiveTab(cb) {
  if (_paramTabUrl) { cb({ url: _paramTabUrl, id: _paramTabId }); return; }
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => cb(tabs[0] || {}));
}
function loadFavourites(cb) {
  chrome.storage.local.get('favourites', data => cb((data && data.favourites) || []));
}
function saveFavourites(favs, cb) {
  chrome.storage.local.set({ favourites: favs }, cb);
}
function openUrl(url, newTab) {
  resolveActiveTab(tab => {
    // In standalone mode, open new tabs in the original window, not the popup window.
    const where = _paramWinId != null ? { windowId: _paramWinId } : {};
    if (newTab) chrome.tabs.create({ url, ...where, ...(tab.index != null ? { index: tab.index + 1 } : {}) });
    else if (tab.id != null) chrome.tabs.update(tab.id, { url });
    else chrome.tabs.create({ url, ...where });
    // In standalone mode the original window is in the background: bring it forward.
    if (_paramWinId != null) chrome.windows.update(_paramWinId, { focused: true, state: 'normal' });
    window.close();
  });
}

// ── State ──
let tabUrl = '';
let ctx = null;          // Sites.getPageContext(tabUrl), or null
let brand = null;        // brand shown
let markets = [];        // markets listed for that brand
let favs = [];           // all favourite codes (shared across brands)
let highlighted = -1;    // keyboard highlight in the market list

const $ = id => document.getElementById(id);
function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  for (const c of children) if (c != null) n.append(c);
  return n;
}
const STAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>';

const onBrandPage = () => !!(ctx && brand && ctx.brand.id === brand.id);
const canSwitch = () => onBrandPage() ? !ctx.isLanguageMaster : brand.sites.length > 0;
const brandFavs = () => favs.filter(c => markets.some(m => m.code === c));
const nameOf = code => (markets.find(m => m.code === code) || { name: code }).name;

function setBrand(id) {
  brand = Sites.getBrand(id) || Sites.getBrand('stressless');
  markets = onBrandPage() ? ctx.markets : brand.locales;
  $('brand-name').textContent = brand.name;
}

// ── Navigate to a market ──
function goToMarket(code) {
  if (!canSwitch()) return;
  if (onBrandPage()) {
    const target = Sites.switchMarket(tabUrl, code);
    if (target) openUrl(target, false);
    return;
  }
  const home = Sites.homeUrl(brand.id, code);
  if (home) openUrl(home, true);
}

// ── Render ──
function render() {
  renderPage();
  renderMarkets();
}

function renderPage() {
  const here = onBrandPage();
  $('page-card').hidden = !here;
  $('places-wrap').hidden = !here;
  $('copies').hidden = !(here && ctx.isLanguageMaster);
  $('empty').hidden = here;

  if (!here) {
    if (ctx) {
      $('empty-title').textContent = `You're on a ${ctx.brand.name} page`;
      $('empty-text').textContent = `Pick ${ctx.brand.name} in the brand menu to work with this page, or pick a ${brand.name} market below to open it.`;
    } else if (brand.sites.length) {
      $('empty-title').textContent = `Not on a ${brand.name} page`;
      $('empty-text').textContent = `Pick a market below to open the ${brand.name} ${brand.sites[0].env === 'test' ? 'test site' : 'website'} in a new tab, or open a ${brand.name} page in AEM.`;
    } else {
      $('empty-title').textContent = `${brand.name} is coming soon`;
      $('empty-text').textContent = `Open a ${brand.name} page in AEM and the switcher will show what you can do there.`;
    }
    return;
  }

  // Page card
  const master = ctx.isLanguageMaster;
  $('page-title').textContent = master ? 'Language master' : (ctx.market ? nameOf(ctx.market) : 'Unknown market');
  $('page-code').textContent = master ? ctx.master : (ctx.market || '');
  const pill = $('env-pill');
  pill.textContent = ENV_LABELS[ctx.env];
  pill.className = 'env-pill env-' + ctx.env;
  $('page-path').textContent = pagePath(tabUrl);
  $('page-path').title = tabUrl;

  // Places
  const places = buildPlaces(ctx, tabUrl);
  $('places').replaceChildren(...places.map(p => el('button', {
    class: 'place' + (p.state === 'current' ? ' current' : ''),
    disabled: p.state === 'off',
    title: p.tip || (p.state === 'ready' ? `Open this page on ${p.label} (${p.sub.toLowerCase()})` : ''),
    'aria-current': p.state === 'current' ? 'page' : 'false',
    onclick: () => { if (p.state === 'ready') openUrl(p.url, p.newTab); },
  }, el('b', {}, p.label), el('small', {}, p.sub))));
  const notes = [...new Set(places.filter(p => p.state === 'off' && p.id.startsWith('aem') && p.tip).map(p => p.tip))];
  $('places-note').textContent = notes.join(' ');
  $('places-note').hidden = notes.length === 0 || master;

  // Language master link / live copies
  const toMaster = ctx.actions.find(a => a.id === 'open-master');
  const link = $('master-link');
  link.hidden = !(toMaster && toMaster.url);
  if (toMaster && toMaster.url) {
    $('master-name').textContent = ctx.master;
    link.onclick = () => openUrl(toMaster.url, false);
  }
  if (master) {
    const copies = ctx.actions.filter(a => a.id === 'open-live-copy' && a.url);
    $('copies-text').textContent = copies.length
      ? "This is a language master. Masters aren't on the live or test site, so open one of its market copies instead:"
      : `This is a language master, but the switcher doesn't know which markets copy "${ctx.master}" yet.`;
    $('copy-list').replaceChildren(...copies.map(a => el('button', {
      class: 'copy-btn', title: `${a.market}`, onclick: () => openUrl(a.url, false),
    }, nameOf(a.market))));
  }
}

function renderMarkets() {
  const q = $('search').value.trim().toLowerCase();
  const here = onBrandPage();
  const current = here ? ctx.market : null;
  const enabled = canSwitch();

  $('markets').hidden = here && ctx.isLanguageMaster;
  $('footer').hidden = $('markets').hidden;
  $('stay-note').textContent = here ? (STAY_NOTES[ctx.env] || '') : (brand.sites.length ? 'opens in a new tab' : '');
  $('markets-off').hidden = enabled;
  $('markets-off').textContent = enabled ? '' : `${brand.name} has no website in the switcher yet. Its markets will work here once it does.`;

  // Favourite chips (hidden while searching)
  const bf = brandFavs();
  $('fav-chips').hidden = !!q || bf.length === 0;
  $('fav-chips').replaceChildren(...bf.slice(0, 9).map((code, i) => el('button', {
    class: 'fav-chip' + (code === current ? ' current' : ''),
    disabled: !enabled,
    title: `${nameOf(code)} (${code}). Press ${i + 1}`,
    onclick: () => goToMarket(code),
  }, el('span', { class: 'num' }, String(i + 1)), nameOf(code))));

  // Market list, grouped
  const hits = markets.filter(m => !q || m.code.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || m.group.toLowerCase().includes(q));
  const list = $('market-list');
  const nodes = [];
  let lastGroup = null;
  hits.forEach((m, i) => {
    if (m.group !== lastGroup) { nodes.push(el('div', { class: 'group' }, plainGroup(m.group))); lastGroup = m.group; }
    const isFav = favs.includes(m.code);
    const isCurrent = m.code === current;
    const tag = isCurrent ? 'Current' : (q && i < 9 ? `press ${i + 1}` : '');
    const star = el('button', {
      class: 'star' + (isFav ? ' on' : ''),
      'aria-label': isFav ? `Remove ${m.name} from favourites` : `Add ${m.name} to favourites`,
      title: isFav ? 'Remove from favourites' : 'Add to favourites',
      onclick: e => { e.stopPropagation(); toggleFav(m.code); },
    });
    star.innerHTML = STAR_SVG;
    nodes.push(el('div', { class: 'market-row' + (isCurrent ? ' current' : '') },
      el('button', { class: 'market-go', disabled: !enabled, 'data-code': m.code, onclick: () => goToMarket(m.code) },
        el('span', { class: 'market-name' }, m.name),
        el('span', { class: 'market-code' }, m.code),
        el('span', { class: 'market-tag' }, tag)),
      star));
  });
  if (hits.length === 0) nodes.push(el('p', { class: 'no-results' }, `No markets match "${$('search').value}".`));
  list.replaceChildren(...nodes);
  highlighted = -1;
}

function toggleFav(code) {
  loadFavourites(cur => {
    const next = cur.includes(code) ? cur.filter(c => c !== code) : [...cur, code];
    saveFavourites(next, () => { favs = next; renderMarkets(); });
  });
}

// ── Brand menu ──
function renderBrandMenu() {
  const menu = $('brand-menu');
  menu.replaceChildren(...Sites.BRANDS.map(b => {
    const available = brandAvailable(b, ctx);
    const note = b.id === brand.id ? 'Showing' : !available ? 'Coming soon'
      : (ctx && ctx.brand.id === b.id) ? 'This page' : b.sites.map(s => ENV_LABELS[s.env]).join(', ');
    return el('button', {
      class: 'brand-opt' + (b.id === brand.id ? ' current' : ''), role: 'menuitem', disabled: !available,
      onclick: () => {
        setBrand(b.id);
        chrome.storage.local.set({ lastBrand: b.id });
        closeBrandMenu();
        $('search').value = '';
        render();
      },
    }, el('span', {}, b.name), el('small', {}, note));
  }));
}
function openBrandMenu() {
  renderBrandMenu();
  $('brand-menu').hidden = false;
  $('brand-btn').setAttribute('aria-expanded', 'true');
  const first = $('brand-menu').querySelector('button:not(:disabled)');
  if (first) first.focus();
}
function closeBrandMenu() {
  $('brand-menu').hidden = true;
  $('brand-btn').setAttribute('aria-expanded', 'false');
}

// ── Settings view (favourites + shortcuts) ──
function showSettings(show) {
  $('view-main').style.display = show ? 'none' : 'flex';
  $('view-settings').hidden = !show;
  $('footer').hidden = show;
  if (show) renderFavList(); else { render(); $('search').focus(); }
}
function renderFavList() {
  const box = $('fav-list');
  const bf = brandFavs();
  if (bf.length === 0) {
    box.replaceChildren(el('p', {}, `No ${brand.name} favourites yet. Click the star next to a market to add one.`));
    return;
  }
  let dragCode = null;
  box.replaceChildren(...bf.map((code, i) => {
    const item = el('div', { class: 'fav-item', draggable: true },
      el('span', { class: 'num' }, i < 9 ? String(i + 1) : ''),
      el('span', { class: 'market-name' }, nameOf(code)),
      el('span', { class: 'market-code' }, code),
      el('span', { class: 'grip', 'aria-hidden': 'true' }, '⠿'),
      el('button', { class: 'remove', 'aria-label': `Remove ${nameOf(code)}`, title: 'Remove',
        onclick: () => loadFavourites(cur => saveFavourites(cur.filter(c => c !== code), () => { favs = cur.filter(c => c !== code); renderFavList(); })) }, '×'));
    item.addEventListener('dragstart', e => { dragCode = code; item.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
    item.addEventListener('dragend', () => { item.classList.remove('dragging'); box.querySelectorAll('.fav-item').forEach(n => n.classList.remove('drag-over')); });
    item.addEventListener('dragover', e => { e.preventDefault(); if (dragCode !== code) item.classList.add('drag-over'); });
    item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
    item.addEventListener('drop', e => {
      e.preventDefault();
      if (!dragCode || dragCode === code) return;
      loadFavourites(cur => {
        const next = cur.filter(c => c !== dragCode);
        next.splice(next.indexOf(code) + (cur.indexOf(dragCode) < cur.indexOf(code) ? 1 : 0), 0, dragCode);
        saveFavourites(next, () => { favs = next; renderFavList(); });
      });
    });
    return item;
  }));
}

// ── Keyboard ──
function rows() { return Array.from(document.querySelectorAll('#market-list .market-go:not(:disabled)')); }
function setHighlight(i) {
  const r = rows();
  r.forEach(b => b.parentElement.classList.remove('kb'));
  if (i < 0 || i >= r.length) { highlighted = -1; return; }
  highlighted = i;
  r[i].parentElement.classList.add('kb');
  r[i].scrollIntoView({ block: 'nearest' });
}
function onKey(e) {
  if (e.key === 'Escape') {
    if (!$('brand-menu').hidden) { closeBrandMenu(); $('brand-btn').focus(); return; }
    if (!$('view-settings').hidden) { showSettings(false); return; }
    window.close();
    return;
  }
  if (!$('view-settings').hidden || !$('brand-menu').hidden || $('markets').hidden) return;
  const search = $('search');
  const inList = document.activeElement === search || document.activeElement === document.body;
  if (!inList) return;
  const r = rows();
  if (e.key === 'Tab' && search.value !== '') {
    e.preventDefault();
    if (!r.length) return;
    setHighlight(e.shiftKey ? (highlighted <= 0 ? r.length - 1 : highlighted - 1) : (highlighted + 1) % r.length);
    return;
  }
  if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight(highlighted + 1 >= r.length ? 0 : highlighted + 1); return; }
  if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight(highlighted <= 0 ? r.length - 1 : highlighted - 1); return; }
  if (e.key === 'Enter') {
    e.preventDefault();
    const t = highlighted >= 0 ? r[highlighted] : r[0];
    if (t) goToMarket(t.dataset.code);
    return;
  }
  // 1–9 (top row or numpad, Shift allowed): Nth search result while searching, else Nth favourite.
  // Market codes and names have no digits, so digits are never needed as search input.
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (m && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const n = Number(m[1]);
    if (search.value !== '') { const t = r[n - 1]; if (t) goToMarket(t.dataset.code); }
    else { const code = brandFavs()[n - 1]; if (code) goToMarket(code); }
  }
}

// ── Init ──
function init() {
  resolveActiveTab(tab => {
    tabUrl = tab.url || '';
    ctx = Sites.getPageContext(tabUrl);
    chrome.storage.local.get(['lastBrand', 'favourites'], data => {
      favs = (data && data.favourites) || [];
      const last = data && data.lastBrand && Sites.getBrand(data.lastBrand);
      const startId = ctx ? ctx.brand.id : (last && brandAvailable(last, null) ? last.id : 'img');
      setBrand(startId);
      render();
    });

    $('search').addEventListener('input', renderMarkets);
    $('search').focus();
    $('brand-btn').addEventListener('click', e => {
      e.stopPropagation();
      if ($('brand-menu').hidden) openBrandMenu(); else closeBrandMenu();
    });
    document.addEventListener('click', e => {
      if (!$('brand-menu').hidden && !$('brand-menu').contains(e.target)) closeBrandMenu();
    });
    $('settings-btn').addEventListener('click', () => showSettings($('view-settings').hidden));
    $('back-btn').addEventListener('click', () => showSettings(false));
    $('shortcuts-link').addEventListener('click', e => {
      e.preventDefault();
      const edge = typeof navigator !== 'undefined' && /Edg\//.test(navigator.userAgent);
      chrome.tabs.create({ url: edge ? 'edge://extensions/shortcuts' : 'chrome://extensions/shortcuts' });
      window.close();
    });
    // Reload button for unpacked installs (store installs have an update_url and update themselves).
    if (chrome.runtime && chrome.runtime.reload && !chrome.runtime.getManifest().update_url) {
      $('reload-section').hidden = false;
      $('reload-btn').addEventListener('click', () => chrome.runtime.reload());
    }
    document.addEventListener('keydown', onKey);
  });
}

if (typeof document !== 'undefined' && document.getElementById('view-main')) init();

if (typeof module !== 'undefined') {
  module.exports = { detectLocale, switchUrl, isStressless, LOCALES, LOCALE_MAP, LOCALE_RE,
    buildPlaces, brandAvailable, plainGroup, pagePath };
}
