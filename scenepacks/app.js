const COUNTER_API_BASE = 'https://api.counterapi.dev/v2/morleyae';
const DOWNLOAD_COUNTER_URL = 'https://scenepacks-counter.knobiwan13.workers.dev/downloads';
const LARGE_FILE_BYTES = 1024 * 1024 * 1024; // 1 GB
const DOWNLOAD_GATE_MODE = 'promo'; // 'promo' (10s own promo -> Google Doc) or 'linkvertise'
const PROMO_WAIT_SECONDS = 20;

const PROMO_CARDS = [
  {
    id: 'promo-presets',
    counterKey: 'ad',
    eyebrow: 'After Effects Presets',
    title: 'morley.ae Editing Presets',
    desc: 'Shakes, CCs, transitions & effects — ready to drop straight into After Effects.',
    video: 'media/promo-presets.mp4?v=60',
    poster: 'covers/promo-presets.jpg',
    ctaLabel: 'Visit Preset Store ↗',
    url: 'https://payhip.com/morleyae'
  }
];
const BASE_PATH = document.body.dataset.base || '';
const INITIAL_PACK_SLUG = document.body.dataset.pack || '';

function assetPath(relPath) {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath) || relPath.startsWith('/')) return relPath;
  return `/scenepacks/${relPath.replace(/^\.?\//, '')}`;
}

function getPackSlug(pack) {
  if (!pack) return '';
  if (pack.slug) return pack.slug;
  return String(pack.id || '')
    .replace(/^(sotr-|the100-|the-rookie-)/, '')
    .replace(/-4k$/, '');
}

function getCleanPackUrl(slug) {
  return `${window.location.origin}/scenepacks/${encodeURIComponent(slug)}`;
}

const SORT_LABELS = {
  newest: 'Sort: Newest',
  downloads: 'Sort: Most Downloaded',
  name: 'Sort: Name A–Z',
  'size-desc': 'Sort: Largest',
  'size-asc': 'Sort: Smallest'
};

const state = {
  packs: [],
  featured: null,
  downloadCounts: {},
  query: '',
  filter: 'all',
  sort: 'newest',
  inlineSuggestion: '',
  hasRevealedInitial: false,
  currentPackId: null,
  savedCatalogScrollY: 0
};

function getDownloadCount(slug) {
  return Number(state.downloadCounts[slug] || 0);
}

function formatCount(n) {
  return Number(n || 0).toLocaleString('en-US');
}

async function incrementPackDownload(slug) {
  if (!slug) return;
  const key = slug.toLowerCase();
  state.downloadCounts[key] = getDownloadCount(key) + 1;
  const detailDlEl = document.getElementById('detailDownloadsValue');
  if (detailDlEl && state.currentPackId === key) {
    detailDlEl.textContent = formatCount(state.downloadCounts[key]);
  }
  renderPacks();

  try {
    const res = await fetch(DOWNLOAD_COUNTER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: key }),
      keepalive: true
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof data.downloads === 'number') {
        state.downloadCounts[key] = data.downloads;
        if (detailDlEl && state.currentPackId === key) {
          detailDlEl.textContent = formatCount(data.downloads);
        }
      }
    }
  } catch {
    // Keep optimistic count if offline
  }
}

const siteToast = document.getElementById('siteToast');
let toastTimer = null;
let toastHideTimer = null;

function showToast(message) {
  if (!siteToast) return;
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  siteToast.classList.remove('is-leaving');
  siteToast.innerHTML = `
    <span class="sk-toast-icon" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 6 9 17l-5-5"></path>
      </svg>
    </span>
    <span>${escapeHtml(message)}</span>
  `;
  siteToast.hidden = false;
  toastTimer = setTimeout(() => {
    siteToast.classList.add('is-leaving');
    toastHideTimer = setTimeout(() => {
      siteToast.hidden = true;
      siteToast.classList.remove('is-leaving');
    }, 180);
  }, 2400);
}

const DISCORD_INVITE_URL = 'https://discord.gg/ehVMQtUacr';

const discordModal = document.getElementById('discordModal');
const discordCloseBtn = document.getElementById('discordCloseBtn');
const discordCopyBtn = document.getElementById('discordCopyBtn');

const promoGateModal = document.getElementById('promoGateModal');
const promoGateCloseBtn = document.getElementById('promoGateCloseBtn');
const promoGateStatus = document.getElementById('promoGateStatus');
const promoGateTimer = document.getElementById('promoGateTimer');
const promoProgressFill = document.getElementById('promoProgressFill');
const promoCardContainer = document.getElementById('promoCardContainer');
const promoGateFooter = document.getElementById('promoGateFooter');
let promoCountdownRaf = null;

function getNextPromoCard() {
  if (PROMO_CARDS.length === 0) return null;
  let lastIdx = -1;
  try {
    lastIdx = Number(sessionStorage.getItem('morley_promo_idx'));
    if (!Number.isFinite(lastIdx)) lastIdx = -1;
  } catch {}
  const nextIdx = (lastIdx + 1) % PROMO_CARDS.length;
  try {
    sessionStorage.setItem('morley_promo_idx', String(nextIdx));
  } catch {}
  return PROMO_CARDS[nextIdx];
}

function closePromoGate() {
  if (promoCountdownRaf) {
    cancelAnimationFrame(promoCountdownRaf);
    promoCountdownRaf = null;
  }
  const vid = promoCardContainer?.querySelector('video');
  if (vid) {
    vid.pause();
    vid.currentTime = 0;
  }
  if (!promoGateModal || promoGateModal.hidden) return;
  promoGateModal.hidden = true;
}

const SOUND_ON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
const SOUND_OFF_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;

function openPromoGate({ pack, slug, targetUrl }) {
  if (!promoGateModal) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  closePromoGate();
  closeSortMenu();

  const promo = getNextPromoCard();
  if (promo) {
    const mediaHtml = promo.video
      ? `<div class="promo-media-wrap">
          <video class="promo-media" src="${escapeHtml(assetPath(promo.video))}" poster="${escapeHtml(assetPath(promo.poster || ''))}" loop playsinline preload="auto"></video>
          <button type="button" class="promo-sound-btn" id="promoSoundBtn" aria-label="Mute video" title="Toggle sound">${SOUND_ON_SVG}</button>
        </div>`
      : `<div class="promo-media-wrap"><img class="promo-media" src="${escapeHtml(assetPath(promo.image))}" alt="${escapeHtml(promo.title)}" decoding="async"></div>`;

    promoCardContainer.innerHTML = `
      ${mediaHtml}
      <div class="promo-body">
        <span class="promo-eyebrow">${escapeHtml(promo.eyebrow)}</span>
        <h2 id="promoGateHeading" class="promo-heading">${escapeHtml(promo.title)}</h2>
        <p class="promo-desc">${escapeHtml(promo.desc)}</p>
        <a class="promo-cta-link" id="promoCtaBtn" href="${escapeHtml(promo.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(promo.ctaLabel)}</a>
      </div>
    `;
    document.getElementById('promoCtaBtn')?.addEventListener('click', () => {
      trackCounter(promo.counterKey || promo.id);
    });
    const vid = promoCardContainer.querySelector('video');
    const soundBtn = document.getElementById('promoSoundBtn');
    const syncSoundIcon = () => {
      if (!vid || !soundBtn) return;
      soundBtn.innerHTML = vid.muted ? SOUND_OFF_SVG : SOUND_ON_SVG;
      soundBtn.setAttribute('aria-label', vid.muted ? 'Unmute video' : 'Mute video');
    };
    if (vid) {
      vid.muted = false;
      vid.volume = 0.75;
      vid.play().catch(() => {
        // Fallback to muted playback if browser policy blocks unmuted autoplay
        vid.muted = true;
        syncSoundIcon();
        vid.play().catch(() => {});
      });
      syncSoundIcon();
      soundBtn?.addEventListener('click', () => {
        vid.muted = !vid.muted;
        if (!vid.muted && vid.paused) vid.play().catch(() => {});
        syncSoundIcon();
      });
    }
  }

  const totalMs = PROMO_WAIT_SECONDS * 1000;
  const startTime = performance.now();
  let lastShownSeconds = PROMO_WAIT_SECONDS;

  promoGateStatus.textContent = `Preparing ${pack.character}…`;
  promoGateTimer.textContent = `${PROMO_WAIT_SECONDS}s`;
  promoGateTimer.classList.remove('is-ready');
  promoProgressFill.classList.remove('is-ready');
  promoProgressFill.style.transform = 'scaleX(0)';

  promoGateFooter.innerHTML = `
    <button type="button" class="modal-btn modal-btn-disabled" id="promoWaitBtn" disabled>
      Download unlocks in ${PROMO_WAIT_SECONDS}s…
    </button>
  `;

  promoGateModal.hidden = false;

  const tick = (now) => {
    const elapsedMs = Math.max(0, now - startTime);
    const progress = Math.min(1, elapsedMs / totalMs);
    const remainingSec = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));

    promoProgressFill.style.transform = `scaleX(${progress.toFixed(4)})`;

    if (remainingSec !== lastShownSeconds && remainingSec > 0) {
      lastShownSeconds = remainingSec;
      promoGateTimer.textContent = `${remainingSec}s`;
      const waitBtn = document.getElementById('promoWaitBtn');
      if (waitBtn) waitBtn.textContent = `Download unlocks in ${remainingSec}s…`;
    }

    if (progress < 1) {
      promoCountdownRaf = requestAnimationFrame(tick);
      return;
    }

    promoCountdownRaf = null;
    promoProgressFill.style.transform = 'scaleX(1)';
    promoGateStatus.textContent = `${pack.character} is ready!`;
    promoGateTimer.textContent = 'Ready';
    promoGateTimer.classList.add('is-ready');
    promoProgressFill.classList.add('is-ready');

    promoGateFooter.innerHTML = '';
    const goLink = createDetailLink({
      href: targetUrl,
      label: 'Continue to Download ↗',
      className: 'modal-btn-primary',
      counterKey: `sp-${pack.id}`,
      downloadSlug: slug
    });
    goLink.addEventListener('click', () => {
      setTimeout(closePromoGate, 150);
    });
    promoGateFooter.appendChild(goLink);
  };

  promoCountdownRaf = requestAnimationFrame(tick);
}

async function copyPlainText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
    return true;
  } catch {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(helper);
    helper.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    helper.remove();
    showToast(ok ? successMsg : 'Could not copy link.');
    return ok;
  }
}

async function copyShareLink(slug) {
  await copyPlainText(getCleanPackUrl(slug), 'Share link copied to clipboard!');
}

function openDiscordModal(triggerEl) {
  state.lastFocused = triggerEl || document.activeElement;
  closeSortMenu();
  trackCounter('dc-server');
  discordModal.hidden = false;
  discordCloseBtn.focus();
}

function closeDiscordModal() {
  if (!discordModal || discordModal.hidden) return;
  discordModal.hidden = true;
  discordCopyBtn.textContent = 'Copy Invite Link';
  if (state.lastFocused && typeof state.lastFocused.focus === 'function') {
    state.lastFocused.focus();
  }
}

function setUrlPackSlug(slug, push = true) {
  const targetUrl = slug
    ? `/scenepacks/${encodeURIComponent(slug)}/`
    : '/scenepacks/';
  const method = push ? 'pushState' : 'replaceState';
  history[method]({ packSlug: slug || null }, '', targetUrl);
}

const prefersReducedMotion =
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let revealObserver = null;

function triggerReveal(el) {
  if (!el || !el.classList.contains('reveal') || el.classList.contains('is-visible')) return;
  el.classList.add('is-visible');
  el.addEventListener(
    'animationend',
    () => {
      el.classList.remove('reveal', 'reveal-soft', 'is-visible');
      el.style.removeProperty('--reveal-delay');
    },
    { once: true }
  );
}

function runCatalogReveal() {
  if (prefersReducedMotion || typeof IntersectionObserver === 'undefined' || catalogView.hidden) {
    return;
  }

  const heroTitle = document.querySelector('.hero-copy h1');
  const heroLead = document.querySelector('.hero-lead');
  const controlsPanel = document.querySelector('.controls-panel');
  const packsPanel = document.querySelector('.packs-panel');

  const topSequence = [
    { el: heroTitle, delay: 0, soft: false },
    { el: heroLead, delay: 45, soft: true },
    { el: controlsPanel, delay: 85, soft: true },
    { el: packsPanel, delay: 115, soft: true }
  ];

  topSequence.forEach(({ el, delay, soft }) => {
    if (!el) return;
    el.classList.remove('reveal', 'reveal-soft', 'is-visible');
    void el.offsetWidth;
    el.classList.add('reveal');
    if (soft) el.classList.add('reveal-soft');
    el.style.setProperty('--reveal-delay', `${delay}ms`);
    requestAnimationFrame(() => triggerReveal(el));
  });

  if (revealObserver) {
    const viewportTop = -120;
    const viewportBottom = window.innerHeight + 160;
    let visibleIdx = 0;

    packsGrid.querySelectorAll('.category-header, .pack-card').forEach((el) => {
      revealObserver.unobserve(el);
      el.classList.remove('reveal', 'reveal-soft', 'is-visible');
      el.style.removeProperty('--reveal-delay');
      const rect = el.getBoundingClientRect();
      if (rect.bottom > viewportTop && rect.top < viewportBottom) {
        void el.offsetWidth;
        el.classList.add('reveal');
        if (el.classList.contains('category-header')) {
          el.classList.add('reveal-soft');
        }
        el.style.setProperty('--reveal-delay', `${130 + Math.min(visibleIdx, 7) * 30}ms`);
        visibleIdx += 1;
        requestAnimationFrame(() => triggerReveal(el));
      } else if (rect.top >= viewportBottom) {
        el.classList.add('reveal');
        if (el.classList.contains('category-header')) {
          el.classList.add('reveal-soft');
        }
        revealObserver.observe(el);
      }
    });
  }
}

function initScrollReveal() {
  if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') return;
  document.documentElement.classList.add('reveal-ready');

  revealObserver = new IntersectionObserver(
    (entries) => {
      let batchIndex = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const target = entry.target;
        revealObserver.unobserve(target);
        if (!target.style.getPropertyValue('--reveal-delay')) {
          target.style.setProperty('--reveal-delay', `${Math.min(batchIndex, 5) * 38}ms`);
          batchIndex += 1;
        }
        triggerReveal(target);
      });
    },
    { threshold: 0.01, rootMargin: '160px 0px 240px 0px' }
  );
}

const searchInput = document.getElementById('searchInput');
const searchGhostTyped = document.getElementById('searchGhostTyped');
const searchGhostRest = document.getElementById('searchGhostRest');
const clearSearchBtn = document.getElementById('clearSearchBtn');

const sortDropdown = document.getElementById('sortDropdown');
const sortTrigger = document.getElementById('sortTrigger');
const sortLabel = document.getElementById('sortLabel');
const sortMenu = document.getElementById('sortMenu');
const sortOptions = [...sortMenu.querySelectorAll('[role="option"]')];

const filterChips = document.getElementById('filterChips');
const resultCount = document.getElementById('resultCount');
const packsGrid = document.getElementById('packsGrid');

const catalogView = document.getElementById('catalogView');
const packDetailView = document.getElementById('packDetailView');
const detailBackBtn = document.getElementById('detailBackBtn');
const detailBreadcrumb = document.getElementById('detailBreadcrumb');
const detailCover = document.getElementById('detailCover');
const detailBadges = document.getElementById('detailBadges');
const detailNewBadge = document.getElementById('detailNewBadge');
const detailTitle = document.getElementById('detailTitle');
const detailSubtitle = document.getElementById('detailSubtitle');
const detailDownloads = document.getElementById('detailDownloads');
const detailDownloadsValue = document.getElementById('detailDownloadsValue');
const detailSpecs = document.getElementById('detailSpecs');
const detailActions = document.getElementById('detailActions');
const detailNote = document.getElementById('detailNote');
const relatedSection = document.getElementById('relatedSection');
const relatedHeading = document.getElementById('relatedHeading');
const relatedGrid = document.getElementById('relatedGrid');
const relatedViewAllBtn = document.getElementById('relatedViewAllBtn');

function trackCounter(name) {
  if (!name) return;
  const safeName = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 64);
  fetch(`${COUNTER_API_BASE}/${encodeURIComponent(safeName)}/up?t=${Date.now()}`, {
    method: 'GET',
    keepalive: true,
    mode: 'cors'
  }).catch(() => {});
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightMatch(text, query) {
  const safe = escapeHtml(text);
  const q = query.trim();
  if (!q) return safe;
  const regex = new RegExp(`(${escapeRegex(escapeHtml(q))})`, 'ig');
  return safe.replace(regex, '<mark>$1</mark>');
}

function isValidUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https?:\/\//i.test(url.trim());
}

/* ---------- Custom Sort Dropdown ---------- */
function openSortMenu() {
  sortDropdown.classList.add('is-open');
  sortMenu.hidden = false;
  sortTrigger.setAttribute('aria-expanded', 'true');
}

function closeSortMenu() {
  sortDropdown.classList.remove('is-open');
  sortMenu.hidden = true;
  sortTrigger.setAttribute('aria-expanded', 'false');
}

function selectSort(value) {
  state.sort = value;
  sortLabel.textContent = SORT_LABELS[value] || 'Sort: Newest';
  sortOptions.forEach((opt) => {
    opt.setAttribute('aria-selected', opt.dataset.value === value ? 'true' : 'false');
  });
  closeSortMenu();
  renderPacks();
}

sortTrigger.addEventListener('click', (event) => {
  event.stopPropagation();
  if (sortMenu.hidden) {
    openSortMenu();
  } else {
    closeSortMenu();
  }
});

sortOptions.forEach((opt) => {
  opt.addEventListener('click', () => {
    selectSort(opt.dataset.value);
    sortTrigger.focus();
  });
});

/* ---------- Inline Searchbar Text Suggestion ---------- */
function clearInlineSuggestion() {
  state.inlineSuggestion = '';
  searchGhostTyped.textContent = '';
  searchGhostRest.textContent = '';
}

function updateInlineSuggestion() {
  const raw = searchInput.value;
  if (!raw || /^\s+$/.test(raw)) {
    clearInlineSuggestion();
    return;
  }

  const lower = raw.toLowerCase();
  const rawCategories = [
    ...(state.featured?.enabled && state.featured.category ? [state.featured.category] : []),
    ...state.packs.map((p) => p.category)
  ].filter(Boolean);

  const categoryAliases = rawCategories.flatMap((cat) =>
    /^the\s+/i.test(cat) ? [cat, cat.replace(/^the\s+/i, '')] : [cat]
  );

  const candidates = [
    ...(state.featured?.enabled ? [state.featured.title] : []),
    ...state.packs.map((p) => p.character),
    ...new Set(categoryAliases),
    ...new Set(state.packs.map((p) => p.fandom))
  ].filter(Boolean);

  const match = candidates.find(
    (text) => text.toLowerCase().startsWith(lower) && text.length > raw.length
  );

  if (!match) {
    clearInlineSuggestion();
    return;
  }

  state.inlineSuggestion = match;
  searchGhostTyped.textContent = raw;
  searchGhostRest.textContent = match.slice(raw.length);
}

function acceptInlineSuggestion() {
  if (!state.inlineSuggestion) return false;
  searchInput.value = state.inlineSuggestion;
  state.query = state.inlineSuggestion;
  clearSearchBtn.classList.add('is-visible');
  clearInlineSuggestion();
  renderPacks();
  return true;
}

/* ---------- Filters & Grid ---------- */
function createChip(label, isActive, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `filter-chip${isActive ? ' active' : ''}`;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderFilters() {
  const showFilters = [
    ...new Set([
      ...(state.featured?.enabled && state.featured.category ? [state.featured.category] : []),
      ...state.packs.map((p) => p.category).filter(Boolean),
      ...state.packs.map((p) => p.fandom).filter(Boolean)
    ])
  ];

  filterChips.innerHTML = '';

  filterChips.appendChild(
    createChip('All', state.filter === 'all', () => {
      state.filter = 'all';
      renderFilters();
      renderPacks();
    })
  );

  showFilters.forEach((label) => {
    filterChips.appendChild(
      createChip(label, state.filter === label, () => {
        state.filter = state.filter === label ? 'all' : label;
        renderFilters();
        renderPacks();
      })
    );
  });
}

function getFilteredPacks() {
  const q = state.query.trim().toLowerCase();

  const filtered = state.packs.filter((pack) => {
    if (state.filter !== 'all' && pack.category !== state.filter && pack.fandom !== state.filter) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      pack.character,
      pack.category,
      pack.fandom,
      ...(Array.isArray(pack.tags) ? pack.tags : [])
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  filtered.sort((a, b) => {
    if (state.sort === 'downloads') {
      const diff = getDownloadCount(getPackSlug(b)) - getDownloadCount(getPackSlug(a));
      if (diff !== 0) return diff;
    }
    if (state.sort === 'name') {
      return (a.character || '').localeCompare(b.character || '');
    }
    if (state.sort === 'size-desc') {
      return (Number(b.sizeBytes) || 0) - (Number(a.sizeBytes) || 0);
    }
    if (state.sort === 'size-asc') {
      return (Number(a.sizeBytes) || 0) - (Number(b.sizeBytes) || 0);
    }
    const dateDiff = new Date(b.addedAt || 0) - new Date(a.addedAt || 0);
    if (dateDiff !== 0) return dateDiff;
    return (Number(b.sizeBytes) || 0) - (Number(a.sizeBytes) || 0);
  });

  return filtered;
}

function shouldShowFeatured() {
  const f = state.featured;
  if (!f || !f.enabled) return false;
  if (state.filter !== 'all' && f.category !== state.filter) return false;

  const q = state.query.trim().toLowerCase();
  if (!q) return true;

  const haystack = [f.title, f.category, f.subtitle, ...(Array.isArray(f.highlights) ? f.highlights : [])]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

function renderFeaturedCardHtml(f) {
  const buyLabel = f.price
    ? `${f.ctaLabel || 'Buy on Payhip'} · ${f.price}`
    : f.ctaLabel || 'Buy on Payhip';

  return `
    <article class="pack-card is-paid" data-featured-card="true">
      <div class="pack-cover-wrap">
        <img class="pack-cover" src="${escapeHtml(assetPath(f.cover))}" alt="${escapeHtml(f.title)}" loading="eager" decoding="async" width="600" height="600">
        <div class="cover-badges">
          <span class="badge badge-res">4K</span>
        </div>
      </div>
      <div class="pack-body">
        <h2 class="pack-title">${escapeHtml(f.title)}</h2>
        <div class="pack-fandom">${escapeHtml(f.subtitle || 'All Movies')}</div>
        <div class="pack-meta">
          <span class="pack-duration">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="2" y="4" width="20" height="16" rx="2"></rect>
              <path d="m10 9 5 3-5 3V9Z"></path>
            </svg>
            ${escapeHtml(f.duration || '90+ Clips')}
          </span>
          <span class="pack-size">${escapeHtml(f.size || '9.26 GB')}</span>
        </div>
        <button class="download-btn download-btn-paid" id="featuredPayhipBtn" type="button">
          <span>${escapeHtml(buyLabel)}</span>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 11 11 5M6 5h5v5"></path>
          </svg>
        </button>
      </div>
    </article>
  `;
}

function getPackDownloadUrl(pack) {
  const docUrl = pack?.links?.docUrl?.trim();
  const primaryUrl = pack?.links?.primary?.trim();
  if (DOWNLOAD_GATE_MODE === 'promo' && isValidUrl(docUrl)) return docUrl;
  if (isValidUrl(primaryUrl)) return primaryUrl;
  if (isValidUrl(docUrl)) return docUrl;
  return '';
}

function renderPackCardHtml(pack) {
  const hasDownload = Boolean(getPackDownloadUrl(pack));
  const btnLabel = hasDownload ? 'Download' : 'Coming Soon';

  return `
    <article class="pack-card" data-card-pack-id="${escapeHtml(pack.id)}">
      <div class="pack-cover-wrap">
        <img class="pack-cover" src="${escapeHtml(assetPath(pack.cover))}" alt="${escapeHtml(pack.character)} - ${escapeHtml(pack.fandom)}" loading="lazy" decoding="async" width="600" height="600">
        <div class="cover-badges">
          <span class="badge badge-res">${escapeHtml(pack.resolution)}</span>
          ${pack.isNew ? '<span class="badge badge-new">New</span>' : ''}
        </div>
      </div>
      <div class="pack-body">
        <h2 class="pack-title">${escapeHtml(pack.character)}</h2>
        <div class="pack-fandom">${escapeHtml(pack.fandom)}</div>
        <div class="pack-meta">
          <span class="pack-duration">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9"></circle>
              <path d="M12 7v5l3 2"></path>
            </svg>
            ${escapeHtml(pack.duration || '—')}
          </span>
          <span class="pack-size">${escapeHtml(pack.size)}</span>
        </div>
        <button class="download-btn${hasDownload ? ' download-btn-ready' : ''}" type="button" data-pack-id="${escapeHtml(pack.id)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M12 3v12"></path>
            <path d="M7 10l5 5 5-5"></path>
            <path d="M5 20h14"></path>
          </svg>
          <span>${btnLabel}</span>
        </button>
      </div>
    </article>
  `;
}

function renderPacks() {
  const items = getFilteredPacks();
  const showFeatured = shouldShowFeatured();
  const total = state.packs.length + (state.featured?.enabled ? 1 : 0);
  const visibleCount = items.length + (showFeatured ? 1 : 0);

  resultCount.textContent =
    visibleCount === total
      ? `Showing all ${total} scenepack${total === 1 ? '' : 's'}`
      : `Showing ${visibleCount} of ${total} scenepacks`;

  if (visibleCount === 0) {
    packsGrid.className = 'packs-grid';
    packsGrid.innerHTML = `
      <div class="empty-state">
        <h3>No scenepacks found</h3>
        <p>Try a different search term or clear your active filters.</p>
      </div>
    `;
    return;
  }

  const isSearching = state.query.trim().length > 0;

  if (!isSearching) {
    // Group packs by category with headings when not searching
    const groupMap = new Map();

    if (showFeatured) {
      const cat = state.featured.category || 'Featured';
      if (!groupMap.has(cat)) groupMap.set(cat, []);
      groupMap.get(cat).push({ isFeatured: true, data: state.featured });
    }

    items.forEach((pack) => {
      const cat = pack.category || pack.fandom || 'Other';
      if (!groupMap.has(cat)) groupMap.set(cat, []);
      groupMap.get(cat).push({ isFeatured: false, data: pack });
    });

    packsGrid.className = 'packs-sections';
    packsGrid.innerHTML = [...groupMap.entries()]
      .map(([cat, entries]) => {
        const cardsHtml = entries
          .map((entry) =>
            entry.isFeatured
              ? renderFeaturedCardHtml(entry.data)
              : renderPackCardHtml(entry.data)
          )
          .join('');
        return `
          <div class="category-group">
            <div class="category-header">
              <h2 class="category-heading">${escapeHtml(cat)}</h2>
              <span class="category-count">${entries.length} ${entries.length === 1 ? 'pack' : 'packs'}</span>
            </div>
            <div class="packs-grid">${cardsHtml}</div>
          </div>
        `;
      })
      .join('');
  } else {
    const featuredHtml = showFeatured ? renderFeaturedCardHtml(state.featured) : '';
    packsGrid.className = 'packs-grid';
    packsGrid.innerHTML = featuredHtml + items.map(renderPackCardHtml).join('');
  }

  packsGrid.querySelector('[data-featured-card]')?.addEventListener('click', () => {
    if (state.featured) openPackPage(getPackSlug(state.featured) || 'katniss-4k-clips', true);
  });

  packsGrid.querySelectorAll('[data-card-pack-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const pack = state.packs.find((p) => p.id === card.dataset.cardPackId);
      if (pack) openPackPage(getPackSlug(pack), true);
    });
  });

  if (!state.hasRevealedInitial) {
    state.hasRevealedInitial = true;
    runCatalogReveal();
  }
}

/* ---------- Dedicated Pack Detail Page ---------- */
function createDetailLink({ href, label, className, counterKey, downloadSlug }) {
  const a = document.createElement('a');
  a.className = `modal-btn ${className}`;
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = label;
  a.addEventListener('click', () => {
    trackCounter(counterKey);
    if (downloadSlug) incrementPackDownload(downloadSlug);
  });
  return a;
}

function renderDetailSpecs(rows) {
  detailSpecs.innerHTML = rows
    .filter((row) => row.value !== undefined && row.value !== null && row.value !== '')
    .map(
      (row) => `
        <div class="modal-detail-row">
          <dt>${escapeHtml(row.label)}</dt>
          <dd${row.id ? ` id="${escapeHtml(row.id)}"` : ''}>${escapeHtml(row.value)}</dd>
        </div>
      `
    )
    .join('');
}

function getPackSequence() {
  const sequence = [];
  if (state.featured?.enabled) {
    sequence.push({
      slug: getPackSlug(state.featured) || 'katniss-4k-clips',
      isFeatured: true,
      data: state.featured
    });
  }
  state.packs.forEach((pack) => {
    sequence.push({ slug: getPackSlug(pack), isFeatured: false, data: pack });
  });
  return sequence;
}

function openPackByDelta(delta) {
  const seq = getPackSequence();
  if (seq.length <= 1) return;
  const currentIdx = seq.findIndex((item) => item.slug === state.currentPackId);
  const nextIdx = currentIdx === -1 ? 0 : (currentIdx + delta + seq.length) % seq.length;
  openPackPage(seq[nextIdx].slug, true);
}

function createSecondaryRow(packId) {
  const row = document.createElement('div');
  row.className = 'modal-secondary-row';

  const linkBtn = document.createElement('button');
  linkBtn.type = 'button';
  linkBtn.className = 'modal-btn modal-btn-copy';
  linkBtn.innerHTML = `
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
    </svg>
    <span>Copy Link</span>
  `;
  linkBtn.addEventListener('click', () => copyShareLink(packId));

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'modal-btn modal-btn-copy';
  nextBtn.innerHTML = `
    <span>Next Pack</span>
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 12h14"></path>
      <path d="m13 5 7 7-7 7"></path>
    </svg>
  `;
  nextBtn.addEventListener('click', () => openPackByDelta(1));

  row.append(linkBtn, nextBtn);
  return row;
}

function getPackSpecs(pack) {
  if (pack.specs) return pack.specs;
  return pack.resolution === '4K'
    ? 'MP4 (H.265) · 23.976 fps'
    : 'MP4 · 23.976 fps';
}

function renderRelatedPacks(currentId, category) {
  const candidates = state.packs.filter(
    (p) => p.id !== currentId && (!category || p.category === category)
  );
  const picks = (candidates.length > 0 ? candidates : state.packs.filter((p) => p.id !== currentId)).slice(0, 4);

  if (picks.length === 0) {
    relatedSection.hidden = true;
    return;
  }

  relatedHeading.textContent = category ? `More in ${category}` : 'More Scenepacks';
  relatedGrid.innerHTML = picks.map(renderPackCardHtml).join('');
  relatedGrid.querySelectorAll('[data-card-pack-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const pack = state.packs.find((p) => p.id === card.dataset.cardPackId);
      if (pack) openPackPage(getPackSlug(pack), true);
    });
  });
  relatedSection.hidden = false;
}

function renderDetailCategoryPills(category, fandom) {
  const pills = [];
  if (category) {
    pills.push(`<span class="detail-category-pill">${escapeHtml(category)}</span>`);
  }
  if (fandom && fandom !== category) {
    pills.push(`<span class="detail-category-pill">${escapeHtml(fandom)}</span>`);
  }
  detailBadges.innerHTML = pills.join('');
}

function openPackPage(packKey, pushHistory = true) {
  closeSortMenu();
  const featuredSlug = getPackSlug(state.featured) || 'katniss-4k-clips';
  const featuredId = state.featured?.id || 'katniss-4k-clips';
  const isFeatured = Boolean(
    state.featured?.enabled && (featuredSlug === packKey || featuredId === packKey)
  );
  const pack = isFeatured
    ? null
    : state.packs.find((p) => getPackSlug(p) === packKey || p.id === packKey);

  if (!isFeatured && !pack) {
    showCatalogView(false);
    return;
  }

  const activeSlug = isFeatured ? featuredSlug : getPackSlug(pack);

  if (!state.currentPackId) {
    state.savedCatalogScrollY = window.scrollY;
  }
  state.currentPackId = activeSlug;

  if (isFeatured) {
    const f = state.featured;
    document.title = `${f.title} — morley.ae`;
    detailCover.src = assetPath(f.cover);
    detailCover.alt = `${f.title} cover`;
    renderDetailCategoryPills(f.category || 'Featured', null);
    detailNewBadge.hidden = !f.isNew;
    detailTitle.textContent = f.title;
    detailSubtitle.textContent = f.subtitle || 'All Movies';
    if (detailDownloads) detailDownloads.hidden = true;
    detailBreadcrumb.textContent = `Scenepacks / ${f.category || 'Featured'} / ${f.title}`;

    renderDetailSpecs([
      { label: 'Resolution', value: '4K (2160p)' },
      { label: 'Specs', value: f.specs || 'MP4 · 23.976 fps · No Watermark' },
      { label: 'Clips', value: f.duration || '90+ Clips' },
      { label: 'File Size', value: f.size || '9.26 GB' },
      { label: 'Price', value: f.price || '6,99 €' }
    ]);

    detailActions.innerHTML = '';
    detailActions.appendChild(
      createDetailLink({
        href: f.payhipUrl,
        label: `${f.ctaLabel || 'Buy on Payhip'} (${f.price || ''}) ↗`,
        className: 'modal-btn-primary',
        counterKey: 'featured-payhip'
      })
    );
    detailActions.appendChild(createSecondaryRow(activeSlug));
    detailNote.textContent = '';
    detailNote.hidden = true;
    renderRelatedPacks(featuredId, f.category);
  } else {
    document.title = `${pack.character} — morley.ae`;
    detailCover.src = assetPath(pack.cover);
    detailCover.alt = `${pack.character} cover`;
    renderDetailCategoryPills(pack.category, pack.fandom);
    detailNewBadge.hidden = !pack.isNew;
    detailTitle.textContent = pack.character;
    detailSubtitle.textContent = pack.fandom;
    if (detailDownloads && detailDownloadsValue) {
      detailDownloadsValue.textContent = formatCount(getDownloadCount(activeSlug));
      detailDownloads.hidden = false;
    }
    detailBreadcrumb.textContent = `Scenepacks / ${pack.category || pack.fandom} / ${pack.character}`;

    renderDetailSpecs([
      { label: 'Resolution', value: pack.resolution },
      { label: 'Specs', value: getPackSpecs(pack) },
      { label: 'Length', value: pack.duration },
      { label: 'File Size', value: pack.size },
      { label: 'Price', value: 'Free' }
    ]);

    detailActions.innerHTML = '';
    const docUrl = pack.links?.docUrl?.trim();
    const primaryUrl = pack.links?.primary?.trim();
    const mirrorUrl = pack.links?.mirror?.trim();
    const adFreeUrl = pack.links?.adFree?.trim();
    const targetUrl = getPackDownloadUrl(pack);

    if (targetUrl) {
      if (DOWNLOAD_GATE_MODE === 'promo' && isValidUrl(docUrl)) {
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'modal-btn modal-btn-primary';
        dlBtn.textContent = 'Download';
        dlBtn.addEventListener('click', () => {
          openPromoGate({ pack, slug: activeSlug, targetUrl: docUrl });
        });
        detailActions.appendChild(dlBtn);
      } else {
        detailActions.appendChild(
          createDetailLink({
            href: targetUrl,
            label: 'Download',
            className: 'modal-btn-primary',
            counterKey: `sp-${pack.id}`,
            downloadSlug: activeSlug
          })
        );
      }
    } else {
      const disabled = document.createElement('button');
      disabled.type = 'button';
      disabled.className = 'modal-btn modal-btn-disabled';
      disabled.disabled = true;
      disabled.textContent = 'Download link coming soon';
      detailActions.appendChild(disabled);
    }

    if (isValidUrl(mirrorUrl)) {
      detailActions.appendChild(
        createDetailLink({
          href: mirrorUrl,
          label: 'Mirror Download ↗',
          className: 'modal-btn-secondary',
          counterKey: `sp-${pack.id}-mirror`,
          downloadSlug: activeSlug
        })
      );
    }

    if (isValidUrl(adFreeUrl)) {
      detailActions.appendChild(
        createDetailLink({
          href: adFreeUrl,
          label: 'Ad-Free Supporter Link ↗',
          className: 'modal-btn-supporter',
          counterKey: `sp-${pack.id}-adfree`,
          downloadSlug: activeSlug
        })
      );
    }

    detailActions.appendChild(createSecondaryRow(activeSlug));

    if (!targetUrl) {
      detailNote.textContent = 'This pack is uploaded and being linked shortly. Check back soon!';
      detailNote.hidden = false;
    } else {
      detailNote.textContent = '';
      detailNote.hidden = true;
    }
    renderRelatedPacks(pack.id, pack.category);
  }

  catalogView.hidden = true;
  packDetailView.hidden = false;
  // Re-trigger smooth entrance on pack switch
  packDetailView.style.animation = 'none';
  void packDetailView.offsetWidth;
  packDetailView.style.animation = '';

  if (pushHistory) {
    setUrlPackSlug(activeSlug, true);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function showCatalogView(pushHistory = true) {
  const wasOnDetail = Boolean(state.currentPackId) || !packDetailView.hidden;
  state.currentPackId = null;
  document.title = 'Scenepacks — morley.ae';
  packDetailView.hidden = true;
  catalogView.hidden = false;

  if (pushHistory) {
    setUrlPackSlug(null, true);
  }

  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  window.scrollTo({ top: state.savedCatalogScrollY || 0, behavior: 'instant' });

  if (wasOnDetail) {
    runCatalogReveal();
  }
}

function extractPackKeyFromLocation() {
  const queryPack = new URLSearchParams(window.location.search).get('pack');
  if (queryPack) return queryPack;

  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  const match = cleanPath.match(/\/scenepacks\/([^/]+)$/);
  if (match && match[1] && match[1] !== 'index.html') {
    return decodeURIComponent(match[1]);
  }
  return INITIAL_PACK_SLUG || '';
}

function syncViewFromUrl() {
  const packKey = extractPackKeyFromLocation();
  if (packKey) {
    openPackPage(packKey, false);
  } else {
    showCatalogView(false);
  }
}

detailBackBtn?.addEventListener('click', () => showCatalogView(true));
relatedViewAllBtn?.addEventListener('click', () => showCatalogView(true));
window.addEventListener('popstate', syncViewFromUrl);

promoGateCloseBtn?.addEventListener('click', closePromoGate);
promoGateModal?.addEventListener('click', (event) => {
  if (event.target === promoGateModal) closePromoGate();
});

document.querySelectorAll('[data-open-discord]').forEach((btn) => {
  btn.addEventListener('click', () => openDiscordModal(btn));
});
discordCloseBtn?.addEventListener('click', closeDiscordModal);
discordModal?.addEventListener('click', (event) => {
  if (event.target === discordModal) closeDiscordModal();
});
discordCopyBtn?.addEventListener('click', async () => {
  const ok = await copyPlainText(DISCORD_INVITE_URL, 'Discord invite copied to clipboard!');
  if (ok) discordCopyBtn.textContent = 'Copied to Clipboard!';
});

/* ---------- Events ---------- */
searchInput.addEventListener('input', (event) => {
  state.query = event.target.value;
  clearSearchBtn.classList.toggle('is-visible', state.query.trim().length > 0);
  updateInlineSuggestion();
  renderPacks();
});

searchInput.addEventListener('keydown', (event) => {
  if (!state.inlineSuggestion) return;
  const atEnd = searchInput.selectionStart === searchInput.value.length && searchInput.selectionEnd === searchInput.value.length;

  if (event.key === 'Tab' || (event.key === 'ArrowRight' && atEnd)) {
    event.preventDefault();
    acceptInlineSuggestion();
  } else if (event.key === 'Escape') {
    clearInlineSuggestion();
  }
});

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  state.query = '';
  clearSearchBtn.classList.remove('is-visible');
  clearInlineSuggestion();
  renderPacks();
  searchInput.focus();
});

document.addEventListener('click', (event) => {
  if (!sortDropdown.contains(event.target)) {
    closeSortMenu();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closePromoGate();
    closeDiscordModal();
    closeSortMenu();
  } else if (!packDetailView.hidden && discordModal.hidden && promoGateModal.hidden && event.key === 'ArrowRight') {
    event.preventDefault();
    openPackByDelta(1);
  } else if (!packDetailView.hidden && discordModal.hidden && promoGateModal.hidden && event.key === 'ArrowLeft') {
    event.preventDefault();
    openPackByDelta(-1);
  }
});

document.addEventListener('dragstart', (event) => {
  if (event.target && event.target.tagName === 'IMG') {
    event.preventDefault();
  }
});

async function init() {
  try {
    const [packsRes, featuredRes, countsRes] = await Promise.all([
      fetch('/scenepacks/data/packs.json', { cache: 'no-store' }),
      fetch('/scenepacks/data/featured.json', { cache: 'no-store' }).catch(() => null),
      fetch(DOWNLOAD_COUNTER_URL, { cache: 'no-store' }).catch(() => null)
    ]);

    if (!packsRes.ok) throw new Error(`HTTP ${packsRes.status}`);
    const data = await packsRes.json();
    state.packs = Array.isArray(data) ? data : [];

    if (featuredRes && featuredRes.ok) {
      try {
        state.featured = await featuredRes.json();
      } catch {
        state.featured = null;
      }
    }

    if (countsRes && countsRes.ok) {
      try {
        const stats = await countsRes.json();
        state.downloadCounts = stats && typeof stats.counts === 'object' ? stats.counts : {};
      } catch {
        state.downloadCounts = {};
      }
    }

    renderFilters();
    renderPacks();
    syncViewFromUrl();
  } catch (err) {
    resultCount.textContent = 'Could not load scenepacks.';
    packsGrid.innerHTML = `
      <div class="empty-state">
        <h3>Failed to load packs</h3>
        <p>Please refresh the page in a moment.</p>
      </div>
    `;
    console.error('Failed to load packs.json:', err);
  }
}

initScrollReveal();
init();
