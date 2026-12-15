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

// When opened as a standalone fallback window, background.js passes the
// original tab's URL and ID as query params so we target the right tab.
const _p = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const _paramTabUrl = _p.get('tabUrl')   || '';
const _paramTabId  = _p.get('tabId')    ? Number(_p.get('tabId'))    : null;
const _paramWinId  = _p.get('windowId') ? Number(_p.get('windowId')) : null;

function resolveActiveTab(cb) {
  if (_paramTabUrl) { cb({ url: _paramTabUrl, id: _paramTabId }); return; }
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => cb(tabs[0] || {}));
}

function switchUrl(url, newCode) {
  if (LOCALE_RE.test(url)) {
    return url.replace(LOCALE_RE, (_, prefix) => prefix + newCode + '/');
  }
  return url.replace(/(stressless\.com\/)/, `$1${newCode}/`);
}

function isStressless(url) {
  return /stressless\.com/.test(url);
}

// ── Storage helpers ──
function loadFavourites(cb) {
  chrome.storage.local.get('favourites', data => cb(data.favourites || []));
}
function saveFavourites(favs, cb) {
  chrome.storage.local.set({ favourites: favs }, cb);
}

// ── Current brand and page ──
let ctx = null;                          // Sites.getPageContext() for the active tab, or null
let brand = Sites.getBrand('stressless'); // brand shown in the list
let brandLocales = brand.locales;
let brandMap = LOCALE_MAP;

function setBrand(id) {
  brand = Sites.getBrand(id) || Sites.getBrand('stressless');
  const onThisBrand = ctx && ctx.brand.id === brand.id;
  brandLocales = onThisBrand ? ctx.markets : brand.locales;
  brandMap = Object.fromEntries(brandLocales.map(l => [l.code, l]));
}

// Can a market be picked right now? On this brand's page always; otherwise only if it has a site.
function canNavigate() {
  return (ctx && ctx.brand.id === brand.id) || !!Sites.homeUrl(brand.id, 'x');
}

function openUrl(tab, url, newTab) {
  if (newTab) chrome.tabs.create({ url, ...(tab.index != null ? { index: tab.index + 1 } : {}) });
  else if (tab.id != null) chrome.tabs.update(tab.id, { url });
  // In standalone mode the original window is in the background — bring it forward.
  if (_paramWinId != null) chrome.windows.update(_paramWinId, { focused: true, state: 'normal' });
}

// ── Navigate to locale ──
function navigateTo(code) {
  if (!canNavigate()) return;
  resolveActiveTab(tab => {
    const url = tab.url || '';
    const onThisBrand = ctx && ctx.brand.id === brand.id;
    const target = onThisBrand ? Sites.switchMarket(url, code) : null;
    if (target) openUrl(tab, target, false);
    else {
      const home = Sites.homeUrl(brand.id, code);
      if (!home) return;
      chrome.tabs.create({ url: home });
    }
    window.close();
  });
}

// ── Page actions (AEM ↔ site, language master ↔ live copy) ──
function renderPageActions() {
  const box = document.getElementById('page-actions');
  box.innerHTML = '';
  if (!ctx || ctx.brand.id !== brand.id) return;
  const notes = [];
  let copiesLabelled = false;
  for (const a of ctx.actions) {
    const isCopy = a.id === 'open-live-copy';
    if (isCopy && !copiesLabelled) {
      const lbl = document.createElement('div');
      lbl.className = 'action-label';
      lbl.textContent = 'Live copies of this master';
      box.appendChild(lbl);
      copiesLabelled = true;
    }
    const btn = document.createElement('button');
    btn.className = 'action-btn' + (isCopy ? ' copy' : '');
    btn.textContent = isCopy ? a.market : a.label;
    if (isCopy) btn.title = a.label;
    btn.dataset.action = a.id;
    if (a.url) {
      btn.addEventListener('click', () => resolveActiveTab(tab => { openUrl(tab, a.url, a.newTab); window.close(); }));
    } else {
      btn.disabled = true;
      btn.title = a.error || 'Not available yet';
      if (a.error && !notes.includes(a.error)) notes.push(a.error);
    }
    box.appendChild(btn);
  }
  const note = document.createElement('div');
  note.className = 'action-note';
  note.textContent = notes.join(' ');
  box.appendChild(note);
}

const ENV_LABELS = { 'live': 'Live', 'test': 'Test', 'aem-editor': 'AEM editor', 'aem-preview': 'AEM preview' };

function renderCurrentBar() {
  const onThisBrand = ctx && ctx.brand.id === brand.id;
  const code = !onThisBrand ? null : ctx.isLanguageMaster ? `master: ${ctx.master}` : ctx.market;
  const loc = onThisBrand && ctx.market ? brandMap[ctx.market] : null;
  document.getElementById('current-code').textContent = code || '(none)';
  document.getElementById('current-name').textContent = loc ? loc.name : '';
  const tag = document.getElementById('env-tag');
  tag.textContent = onThisBrand ? ENV_LABELS[ctx.env] : '';
  tag.style.display = onThisBrand ? '' : 'none';
}

function activeCode() {
  return ctx && ctx.brand.id === brand.id ? ctx.market : null;
}

function renderAll(favs) {
  renderCurrentBar();
  renderPageActions();
  renderSwitchTab(activeCode(), favs, document.getElementById('search').value);
  renderManageTab(favs);
}

// ── Render switch tab ──
function renderSwitchTab(activeCode, favs, filter) {
  const container = document.getElementById('locale-list');
  const noResults = document.getElementById('no-results');
  container.innerHTML = '';

  const q = (filter || '').toLowerCase().trim();
  let visibleCount = 0;

  // --- FAVOURITES SECTION (only this brand's) ---
  favs = favs.filter(c => brandMap[c]);
  if (!q && favs.length > 0) {
    const label = document.createElement('div');
    label.className = 'group-label';
    label.textContent = '★ Favourites';
    container.appendChild(label);

    favs.forEach((code, idx) => {
      const locale = brandMap[code];
      if (!locale) return;
      const item = makeLocaleItem(locale, activeCode, favs, idx + 1);
      container.appendChild(item);
      visibleCount++;
    });
  }

  // --- ALL LOCALES BY GROUP ---
  const groups = {};
  for (const l of brandLocales) {
    if (q && !l.code.toLowerCase().includes(q) && !l.name.toLowerCase().includes(q) && !l.group.toLowerCase().includes(q)) continue;
    if (!groups[l.group]) groups[l.group] = [];
    groups[l.group].push(l);
  }

  let searchResultIndex = 0;
  for (const [groupName, items] of Object.entries(groups)) {
    const label = document.createElement('div');
    label.className = 'group-label';
    label.textContent = groupName;
    container.appendChild(label);

    for (const locale of items) {
      searchResultIndex++;
      const shiftBadge = (q && searchResultIndex <= 9) ? searchResultIndex : null;
      const item = makeLocaleItem(locale, activeCode, favs, shiftBadge, !!q);
      container.appendChild(item);
      visibleCount++;
    }
  }

  noResults.style.display = visibleCount === 0 ? 'block' : 'none';
}

function makeLocaleItem(locale, activeCode, favs, shortcutNum, isSearchBadge = false) {
  const isFav = favs.includes(locale.code);
  const isActive = locale.code === activeCode;

  const item = document.createElement('div');
  item.className = 'locale-item' + (isActive ? ' active' : '') + (canNavigate() ? '' : ' disabled');
  if (!canNavigate()) item.title = `${brand.name} doesn't have a site set up yet. Open one of its AEM pages to switch markets there.`;
  item.dataset.code = locale.code;

  // shortcut badge (favourites when search is empty, search results otherwise; 1-indexed)
  const badge = document.createElement('span');
  badge.className = 'shortcut-badge';
  badge.textContent = shortcutNum !== null ? shortcutNum : '';
  badge.style.visibility = shortcutNum !== null ? 'visible' : 'hidden';
  if (isSearchBadge && shortcutNum !== null) badge.classList.add('search-badge');

  const code = document.createElement('span');
  code.className = 'locale-code';
  code.textContent = locale.code;

  const name = document.createElement('span');
  name.className = 'locale-name';
  name.textContent = locale.name;

  const favBtn = document.createElement('button');
  favBtn.className = 'fav-btn' + (isFav ? ' is-fav' : '');
  favBtn.title = isFav ? 'Remove from favourites' : 'Add to favourites';
  favBtn.textContent = '★';

  favBtn.addEventListener('click', e => {
    e.stopPropagation();
    loadFavourites(currentFavs => {
      let newFavs;
      if (currentFavs.includes(locale.code)) {
        newFavs = currentFavs.filter(c => c !== locale.code);
      } else {
        newFavs = [...currentFavs, locale.code];
      }
      saveFavourites(newFavs, () => {
        renderSwitchTab(activeCode, newFavs, document.getElementById('search').value);
      });
    });
  });

  item.appendChild(badge);
  item.appendChild(code);
  item.appendChild(name);
  item.appendChild(favBtn);

  item.addEventListener('click', () => navigateTo(locale.code));

  return item;
}

// ── Render manage tab ──
function renderManageTab(favs) {
  const container = document.getElementById('fav-list');
  container.innerHTML = '';
  favs = favs.filter(c => brandMap[c]); // only this brand's favourites; reordering works on codes

  if (favs.length === 0) {
    container.innerHTML = '<div class="empty-favs"><span class="em">★</span>No favourites yet.<br>Star locales in the Switch tab.</div>';
    return;
  }

  let dragSrc = null;

  favs.forEach((code, idx) => {
    const locale = brandMap[code];
    if (!locale) return;

    const item = document.createElement('div');
    item.className = 'fav-manage-item';
    item.draggable = true;
    item.dataset.code = code;

    item.innerHTML = `
      <span class="fav-num">${idx + 1}</span>
      <span class="fav-code">${locale.code}</span>
      <span class="fav-name">${locale.name}</span>
      <span class="fav-handle">⠿</span>
      <button class="remove-btn" title="Remove">×</button>
    `;

    item.querySelector('.remove-btn').addEventListener('click', e => {
      e.stopPropagation();
      loadFavourites(currentFavs => {
        const newFavs = currentFavs.filter(c => c !== code);
        saveFavourites(newFavs, () => renderManageTab(newFavs));
      });
    });

    // Drag events
    item.addEventListener('dragstart', e => {
      dragSrc = item;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      document.querySelectorAll('.fav-manage-item').forEach(i => i.classList.remove('drag-over'));
    });
    item.addEventListener('dragover', e => {
      e.preventDefault();
      document.querySelectorAll('.fav-manage-item').forEach(i => i.classList.remove('drag-over'));
      if (item !== dragSrc) item.classList.add('drag-over');
    });
    item.addEventListener('drop', e => {
      e.preventDefault();
      if (!dragSrc || dragSrc === item) return;

      loadFavourites(currentFavs => {
        const srcCode = dragSrc.dataset.code;
        const tgtCode = item.dataset.code;
        const srcIdx = currentFavs.indexOf(srcCode);
        const tgtIdx = currentFavs.indexOf(tgtCode);
        const newFavs = [...currentFavs];
        newFavs.splice(srcIdx, 1);
        newFavs.splice(tgtIdx, 0, srcCode);
        saveFavourites(newFavs, () => renderManageTab(newFavs));
      });
    });

    container.appendChild(item);
  });
}

// ── Main init ──
resolveActiveTab(tab => {
  const url = tab.url || '';

  ctx = Sites.getPageContext(url);

  // Brand picker: the page's brand if we're on one, otherwise the last brand picked.
  const sel = document.getElementById('brand-select');
  for (const b of Sites.BRANDS) {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = b.name + (b.sites.length ? '' : ' (AEM only)');
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => {
    setBrand(sel.value);
    chrome.storage.local.set({ lastBrand: brand.id });
    loadFavourites(renderAll);
  });

  chrome.storage.local.get('lastBrand', data => {
    setBrand(ctx ? ctx.brand.id : (data && data.lastBrand) || 'stressless');
    sel.value = brand.id;
    loadFavourites(renderAll);
  });

  // Search filter
  const searchEl = document.getElementById('search');
  searchEl.addEventListener('input', () => {
    loadFavourites(favs => {
      renderSwitchTab(activeCode(), favs, searchEl.value);
    });
  });
  searchEl.focus();

  // ── Keyboard navigation state ──
  let highlightedIndex = -1;

  function getVisibleItems() {
    return Array.from(document.querySelectorAll('#locale-list .locale-item'));
  }

  function setHighlight(idx) {
    const items = getVisibleItems();
    items.forEach(i => i.classList.remove('kb-highlight'));
    if (idx < 0 || idx >= items.length) {
      highlightedIndex = -1;
      return;
    }
    highlightedIndex = idx;
    items[idx].classList.add('kb-highlight');
    items[idx].scrollIntoView({ block: 'nearest' });
  }

  // Reset highlight whenever list re-renders
  const origRender = renderSwitchTab;
  searchEl.addEventListener('input', () => {
    highlightedIndex = -1;
  });

  document.addEventListener('keydown', e => {
    const items = getVisibleItems();

    // Tab cycles through results when search has text
    if (e.key === 'Tab' && searchEl.value !== '') {
      e.preventDefault();
      if (items.length === 0) return;
      const next = e.shiftKey
        ? (highlightedIndex <= 0 ? items.length - 1 : highlightedIndex - 1)
        : (highlightedIndex + 1) % items.length;
      setHighlight(next);
      return;
    }

    // ArrowDown / ArrowUp also navigate
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight(highlightedIndex + 1 >= items.length ? 0 : highlightedIndex + 1);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight(highlightedIndex <= 0 ? items.length - 1 : highlightedIndex - 1);
      return;
    }

    // Enter: pick highlighted item, or first item if nothing highlighted
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = highlightedIndex >= 0 ? items[highlightedIndex] : items[0];
      if (target) navigateTo(target.dataset.code);
      return;
    }

    // 1–9 (with or without Shift) picks the Nth search result when the search has text,
    // or the Nth favourite when the search is empty. Locale codes/names contain no digits,
    // so digits are never needed as search input.
    // e.key is '!','@','#'… when shift is held, so read the digit from e.code instead
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const digit = m ? parseInt(m[1]) : NaN;
    if (!isNaN(digit) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (searchEl.value !== '') {
        const target = items[digit - 1];
        if (target) navigateTo(target.dataset.code);
      } else {
        loadFavourites(favs => {
          const code = favs.filter(c => brandMap[c])[digit - 1];
          if (code) navigateTo(code);
        });
      }
      return;
    }

    if (e.key === 'Escape') window.close();
  });

  // Tab switching
  const tabSwitch = document.getElementById('tab-switch');
  const tabManage = document.getElementById('tab-manage');
  const viewSwitch = document.getElementById('view-switch');
  const viewManage = document.getElementById('view-manage');

  tabSwitch.addEventListener('click', () => {
    tabSwitch.classList.add('active');
    tabManage.classList.remove('active');
    viewSwitch.style.display = 'flex';
    viewManage.style.display = 'none';
    searchEl.focus();
  });

  tabManage.addEventListener('click', () => {
    tabManage.classList.add('active');
    tabSwitch.classList.remove('active');
    viewSwitch.style.display = 'none';
    viewManage.style.display = 'flex';
    loadFavourites(favs => renderManageTab(favs));
  });

  // Shortcut link — can't navigate chrome:// pages, so copy to clipboard hint
  document.getElementById('shortcuts-link').addEventListener('click', e => {
    e.preventDefault();
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    window.close();
  });
});

if (typeof module !== 'undefined') {
  module.exports = { detectLocale, switchUrl, isStressless, LOCALES, LOCALE_MAP, LOCALE_RE };
}
