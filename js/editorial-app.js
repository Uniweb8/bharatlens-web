/**
 * BharatLens HQ (https://bharatlenshq.com)
 * Module 4: editorial-app.js
 * Main SPA Router (home, reader, store, membership, support, account) with full URL hash deep-linking,
 * Light-Theme Editorial Hero (2 CTAs: Read Full Report + Download Study Notes PDF),
 * Series Hub, Category Filter, Search, Editorial Cards (with corner Notes PDF badge),
 * Magazine-Grade Article Reader (Sticky Notes PDF Card, Key Stats Table-Box, YouTube Short,
 * Live Debate Poll, 1-Click Share, Cross-Platform Social Strip, Related Series),
 * Email Lead Capture Banner, and PWA Install + Service Worker.
 */
(function (window, document) {
  'use strict';

  const U = window.BLUtils;

  const VIEW_IDS = {
    home: 'home-view',
    reader: 'reader-view',
    store: 'store-view',
    membership: 'membership-view',
    support: 'support-view',
    account: 'account-view'
  };

  const SOCIALS = {
    youtube: 'https://www.youtube.com/@BharatLens_HQ',
    x: 'https://x.com/BharatLens_HQ',
    instagram: 'https://www.instagram.com/bharatlens_hq/',
    facebook: 'https://www.facebook.com/profile.php?id=61598009308530'
  };

  const state = {
    site: {
      brand: 'Bharat Lens',
      domain: 'https://bharatlenshq.com',
      handle: '@BharatLens_HQ',
      tagline: "Deep-Dive Analysis on India's Space, Defense, Geopolitics & Economy"
    },
    articles: [],
    currentView: 'home',
    currentCat: 'All',
    currentSeries: 'All',
    searchQuery: '',
    currentArticleId: null,
    initialized: false
  };

  function track(eventType, meta) {
    if (window.BLAnalytics && typeof window.BLAnalytics.trackEvent === 'function') {
      window.BLAnalytics.trackEvent(eventType, meta);
    }
  }

  // ---------------------------------------------------------------------------
  // Reading Progress Bar
  // ---------------------------------------------------------------------------
  window.addEventListener('scroll', function () {
    const bar = document.getElementById('read-progress');
    if (!bar) return;
    const h = document.documentElement;
    const maxScroll = Math.max(1, h.scrollHeight - h.clientHeight);
    bar.style.width = Math.min(100, (h.scrollTop / maxScroll) * 100) + '%';
  }, { passive: true });

  // ---------------------------------------------------------------------------
  // Boot Application
  // ---------------------------------------------------------------------------
  async function init() {
    if (state.initialized) return;
    state.initialized = true;

    try {
      const res = await fetch('/data/articles.json', { cache: 'no-cache' });
      if (res.ok) {
        const json = await res.json();
        if (json.site) state.site = Object.assign({}, state.site, json.site);
        if (Array.isArray(json.articles)) state.articles = json.articles;
      }
    } catch (e) {
      console.warn('[BLApp] Failed to fetch articles.json:', e);
    }

    // Apply Admin local override if present
    const localOverride = localStorage.getItem('bharatlens_custom_articles');
    if (localOverride) {
      const parsed = U.safeJsonParse(localOverride, null);
      if (Array.isArray(parsed) && parsed.length) {
        state.articles = parsed;
      }
    }

    // Initialize Store catalog in parallel so corner Study Notes badges match live prices
    if (window.BLStore && typeof window.BLStore.init === 'function') {
      await window.BLStore.init();
    }

    renderHero();
    renderSeriesStrip();
    renderCategoryFilters();
    renderGrid();
    renderHomeLeadBanner();

    window.addEventListener('hashchange', handleHashRoute);
    handleHashRoute();

    // Keep reader/cards in sync if auth changes (e.g., Insider/Pro unlocks notes)
    window.addEventListener('bl:authchange', function () {
      renderHero();
      renderGrid();
      if (state.currentView === 'reader' && state.currentArticleId) {
        renderReader(state.currentArticleId);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // SPA Router & URL Hash Deep-Linking
  // Supports: #home, #article/<id>, #store, #store/<cat>, #store/product/<id>,
  //           #membership, #support, #donate, #funding, #account, #account/<tab>
  // ---------------------------------------------------------------------------
  function showOnlyView(viewKey) {
    state.currentView = viewKey;
    Object.keys(VIEW_IDS).forEach(function (k) {
      const el = document.getElementById(VIEW_IDS[k]);
      if (el) el.style.display = (k === viewKey) ? 'block' : 'none';
    });

    // Update active state on primary nav links using [data-nav-view]
    const navTarget = viewKey === 'reader' ? 'home' : viewKey;
    document.querySelectorAll('[data-nav-view]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-nav-view') === navTarget);
    });

    // Close mobile drawer if open
    const drawer = document.getElementById('mobile-nav-drawer');
    if (drawer) drawer.classList.remove('open');
  }

  function navigate(route) {
    const clean = String(route || 'home').replace(/^#/, '');
    if (location.hash === '#' + clean) {
      handleHashRoute();
    } else {
      location.hash = clean;
    }
  }

  async function handleHashRoute() {
    const raw = (location.hash || '').replace(/^#/, '').trim();
    const parts = raw ? raw.split('/') : ['home'];
    const head = (parts[0] || 'home').toLowerCase();

    if (head === 'article' && parts[1]) {
      const articleId = decodeURIComponent(parts.slice(1).join('/'));
      showOnlyView('reader');
      renderReader(articleId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (head === 'store') {
      showOnlyView('store');
      document.title = 'BharatLens HQ Store — Study Notes, Software, Hard Copy & Services';
      if (parts[1] === 'product' && parts[2]) {
        const prodId = decodeURIComponent(parts[2]);
        if (window.BLStore) {
          await window.BLStore.renderStoreView('all');
          window.BLStore.openProductById(prodId);
        }
      } else {
        const catArg = parts[1] ? decodeURIComponent(parts[1]) : 'all';
        if (window.BLStore) await window.BLStore.renderStoreView(catArg);
      }
      track('page_view', { view: 'store', category: parts[1] || 'all' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (head === 'membership' || head === 'memberships') {
      showOnlyView('membership');
      document.title = 'Memberships — BharatLens HQ';
      if (window.BLStore) await window.BLStore.renderMembershipView();
      track('page_view', { view: 'membership' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (head === 'support' || head === 'donate' || head === 'funding') {
      showOnlyView('support');
      document.title = 'Donate & Strategic Funding — BharatLens HQ';
      if (window.BLStore) await window.BLStore.renderSupportView();
      track('page_view', { view: 'support' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (head === 'account') {
      showOnlyView('account');
      document.title = 'My Account Dashboard — BharatLens HQ';
      const tab = parts[1] || 'library';
      if (window.BLAuth) await window.BLAuth.renderAccountView(tab);
      track('page_view', { view: 'account', category: tab });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Default: Home View (also supports anchor scrolling like #about or #contact)
    showOnlyView('home');
    document.title = "BharatLens HQ — Deep-Dive Analysis on India's Space, Defense, Geopolitics & Economy";
    track('page_view', { view: 'home' });

    if (head && head !== 'home') {
      const anchor = document.getElementById(head);
      if (anchor) {
        setTimeout(function () { anchor.scrollIntoView({ behavior: 'smooth' }); }, 60);
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------------------------------------------------------------------------
  // Light-Theme Editorial Hero (#hero-slot) — 2 Prominent CTAs
  // ---------------------------------------------------------------------------
  function getNoteForArticle(article) {
    if (window.BLStore && typeof window.BLStore.findNoteProductForArticle === 'function') {
      return window.BLStore.findNoteProductForArticle(article);
    }
    return null;
  }

  function renderHero() {
    const slot = document.getElementById('hero-slot');
    if (!slot || !state.articles.length) return;

    const feat = state.articles.find(function (a) { return a.featured; }) || state.articles[0];
    const noteProd = getNoteForArticle(feat);
    const notePriceLabel = noteProd
      ? (window.BLStore && window.BLStore.isProductUnlocked(noteProd) ? 'Download Study Notes PDF (Unlocked)' : ('Download Study Notes PDF (' + U.formatINR(noteProd.priceInr) + ')'))
      : 'Download Study Notes PDF';

    slot.innerHTML =
      '<div class="editorial-hero">' +
        '<div class="editorial-hero-grid">' +
          '<div class="hero-content">' +
            '<div class="hero-meta-row">' +
              '<span class="badge badge-navy-solid">' + U.esc(feat.series || 'Featured') + ' • ' + U.esc(feat.part || 'Report') + '</span>' +
              '<span class="badge badge-gold">' + U.esc(feat.category) + '</span>' +
              '<span class="hero-meta-text">' + U.esc(U.formatDate(feat.date)) + ' • ' + U.esc(feat.readTime || '5 min read') + '</span>' +
            '</div>' +
            '<h1 class="hero-headline">' + U.esc(feat.title) + '</h1>' +
            (feat.titleHi ? '<div class="hero-hindi-sub">' + U.esc(feat.titleHi) + '</div>' : '') +
            '<p class="hero-summary">' + U.esc(feat.summary) + '</p>' +
            '<div class="hero-metrics-grid">' +
              (feat.keyStats || []).slice(0, 4).map(function (s) {
                return '<div class="hero-metric-box">' +
                  '<span class="hero-metric-label">' + U.esc(s.label) + '</span>' +
                  '<span class="hero-metric-value">' + U.esc(s.value) + '</span>' +
                '</div>';
              }).join('') +
            '</div>' +
            '<div class="hero-cta-row">' +
              '<button type="button" class="btn btn-navy btn-lg" onclick="BLApp.openArticle(\'' + U.esc(feat.id) + '\')">Read Full Report →</button>' +
              (noteProd
                ? '<button type="button" class="btn btn-gold btn-lg" onclick="BLStore && BLStore.openProductById(\'' + U.esc(noteProd.id) + '\')">📄 ' + U.esc(notePriceLabel) + '</button>'
                : '<button type="button" class="btn btn-gold btn-lg" onclick="BLApp.navigate(\'store/soft-digital\')">📄 Browse Study Notes PDFs</button>') +
            '</div>' +
          '</div>' +
          '<div class="hero-media-col">' +
            '<div class="hero-cover-frame">' +
              '<div class="hero-cover-stage">' +
                '<img src="' + U.esc(U.safeUrl(feat.cover, '/assets/brahmos2.jpg')) + '" alt="' + U.esc(feat.title) + '" />' +
                '<span class="hero-cover-badge">★ Flagship Briefing</span>' +
              '</div>' +
              '<div class="hero-cover-caption">' +
                '<span class="hero-caption-label">Primary-Source Verified Analysis</span>' +
                '<span class="hero-caption-code">' + U.esc(feat.noteProductId || 'BLHQ-REPORT') + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // Series Strip, Category Filter Bar & Search
  // ---------------------------------------------------------------------------
  function renderSeriesStrip() {
    const strip = document.getElementById('series-strip');
    if (!strip) return;

    const counts = {};
    state.articles.forEach(function (a) {
      const s = a.series || 'Special Report';
      counts[s] = (counts[s] || 0) + 1;
    });

    const icons = {
      'Gaganyaan': '🚀',
      'India Power': '✈️',
      'Economy & Trade': '📈',
      'Geopolitics': '🌐'
    };

    const items = ['All'].concat(Object.keys(counts));
    strip.innerHTML =
      '<span class="series-strip-label">Series Hub:</span>' +
      items.map(function (ser) {
        const active = state.currentSeries === ser;
        const cnt = ser === 'All' ? state.articles.length : counts[ser];
        const label = ser === 'All' ? 'All Series' : ((icons[ser] ? icons[ser] + ' ' : '') + ser);
        return '<button type="button" class="series-pill ' + (active ? 'active' : '') + '" onclick="BLApp.filterSeries(\'' + U.esc(ser) + '\')">' +
          '<span>' + U.esc(label) + '</span>' +
          '<span class="series-count">' + cnt + '</span>' +
        '</button>';
      }).join('');
  }

  function renderCategoryFilters() {
    const bar = document.getElementById('cat-filter-bar');
    if (!bar) return;

    const cats = ['All', 'Space & ISRO', 'Defense', 'Economy', 'Geopolitics'];
    state.articles.forEach(function (a) {
      if (a.category && cats.indexOf(a.category) === -1) cats.push(a.category);
    });

    bar.innerHTML = cats.map(function (c) {
      return '<button type="button" class="pill ' + (state.currentCat === c ? 'active' : '') + '" onclick="BLApp.filterCat(\'' + U.esc(c) + '\')">' + U.esc(c === 'All' ? 'All Categories' : c) + '</button>';
    }).join('');
  }

  function filterCat(cat, btnEl) {
    state.currentCat = cat || 'All';
    state.currentSeries = 'All';
    if (btnEl) {
      document.querySelectorAll('[data-editorial-cat]').forEach(function (b) { b.classList.remove('active'); });
      btnEl.classList.add('active');
    }
    if (state.currentView !== 'home') navigate('home');
    renderSeriesStrip();
    renderCategoryFilters();
    renderGrid();
  }

  function filterSeries(ser) {
    state.currentSeries = ser || 'All';
    state.currentCat = 'All';
    renderSeriesStrip();
    renderCategoryFilters();
    renderGrid();
  }

  function setSearch(q) {
    state.searchQuery = String(q || '');
    renderGrid();
  }

  // ---------------------------------------------------------------------------
  // Editorial Cards Grid (#articles-grid) — Corner Notes PDF Badge
  // ---------------------------------------------------------------------------
  function renderGrid() {
    const grid = document.getElementById('articles-grid');
    if (!grid) return;

    const searchBox = document.getElementById('search-box');
    const q = (searchBox ? searchBox.value : state.searchQuery).toLowerCase().trim();

    const list = state.articles.filter(function (a) {
      const matchCat = state.currentCat === 'All' || a.category === state.currentCat;
      const matchSer = state.currentSeries === 'All' || a.series === state.currentSeries;
      const matchQ = !q || (a.title + ' ' + (a.titleHi || '') + ' ' + (a.summary || '') + ' ' + (a.series || '') + ' ' + (a.category || '')).toLowerCase().includes(q);
      return matchCat && matchSer && matchQ;
    });

    const countEl = document.getElementById('articles-count-meta');
    if (countEl) countEl.textContent = list.length + ' Report' + (list.length === 1 ? '' : 's');

    if (!list.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
          '<div class="empty-state-title">No matching reports found</div>' +
          '<div class="empty-state-desc">Try a different keyword or reset the category filter.</div>' +
          '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLApp.filterCat(\'All\')">Show All Reports</button>' +
        '</div>';
      return;
    }

    grid.innerHTML = list.map(function (a) {
      const noteProd = getNoteForArticle(a);
      const noteLabel = noteProd
        ? (window.BLStore && window.BLStore.isProductUnlocked(noteProd) ? '✓ Notes PDF' : ('📄 Notes PDF ' + U.formatINR(noteProd.priceInr)))
        : '📄 Notes PDF ₹29';
      const noteId = noteProd ? noteProd.id : (a.noteProductId || 'BLHQ-NOTE-BRAHMOS2');

      return '<article class="article-card" onclick="BLApp.openArticle(\'' + U.esc(a.id) + '\')">' +
        '<div class="article-thumb">' +
          '<img src="' + U.esc(U.safeUrl(a.cover, '/assets/gaganyaan.jpg')) + '" alt="' + U.esc(a.title) + '" loading="lazy" />' +
          '<span class="article-cat-tag">' + U.esc((a.series || a.category) + (a.part ? ' • ' + a.part : '')) + '</span>' +
          '<button type="button" class="article-notes-pill" title="Open Study Notes PDF" onclick="event.stopPropagation(); BLStore && BLStore.openProductById(\'' + U.esc(noteId) + '\')">' + U.esc(noteLabel) + '</button>' +
        '</div>' +
        '<div class="article-card-body">' +
          '<div class="article-meta-line">' +
            '<span>' + U.esc(a.category) + '</span><span>•</span><span>' + U.esc(U.formatDate(a.date)) + '</span><span>•</span><span>' + U.esc(a.readTime || '5 min read') + '</span>' +
          '</div>' +
          '<h3 class="article-card-title">' + U.esc(a.title) + '</h3>' +
          (a.titleHi ? '<div class="article-card-hindi">' + U.esc(a.titleHi) + '</div>' : '') +
          '<p class="article-card-excerpt">' + U.esc(a.summary) + '</p>' +
          '<div class="article-card-footer">' +
            '<span class="article-read-cta">Read Report →</span>' +
            '<button type="button" class="article-notes-link" onclick="event.stopPropagation(); BLStore && BLStore.openProductById(\'' + U.esc(noteId) + '\')">' + U.esc(noteLabel) + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function renderHomeLeadBanner() {
    if (window.BLAnalytics && typeof window.BLAnalytics.renderLeadCaptureBanner === 'function') {
      window.BLAnalytics.renderLeadCaptureBanner('home-lead-banner', {
        source: 'home_editorial',
        heading: 'Weekly BharatLens HQ Strategic Dossiers + Free 2-Page Sample Study Notes PDF',
        subtitle: 'Receive primary-source verified ISRO, DRDO, Economy & Geopolitics reports and download our A4 Sample Study Notes PDF right away.'
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Deep-Dive Magazine Article Reader (#reader-view)
  // ---------------------------------------------------------------------------
  function openArticle(id) {
    navigate('article/' + encodeURIComponent(id));
  }

  function showHome() {
    navigate('home');
  }

  function votePoll(articleId, idx) {
    const key = 'bl_poll_' + articleId;
    const counts = U.safeJsonParse(localStorage.getItem(key), [14, 11]);
    counts[idx] = (counts[idx] || 0) + 1;
    localStorage.setItem(key, JSON.stringify(counts));
    localStorage.setItem(key + '_voted', String(idx));
    window.showToast('Vote recorded! Thank you for joining the debate.', 'success');
    renderReader(articleId);
  }

  function copyArticleLink(articleId) {
    const url = 'https://bharatlenshq.com/#article/' + encodeURIComponent(articleId);
    U.copyText(url, 'Article link copied to clipboard!');
  }

  function renderReader(id) {
    const rv = document.getElementById('reader-view');
    if (!rv) return;

    const a = state.articles.find(function (x) { return x.id === id; });
    if (!a) {
      window.showToast('Report not found — returning to Home.', 'warning');
      return showHome();
    }

    state.currentArticleId = a.id;
    document.title = a.title + ' | BharatLens HQ';
    track('page_view', { view: 'reader', productId: a.id, productTitle: a.title, category: a.category });

    const noteProd = getNoteForArticle(a);
    const noteUnlocked = noteProd && window.BLStore && window.BLStore.isProductUnlocked(noteProd);
    const key = 'bl_poll_' + a.id;
    const counts = U.safeJsonParse(localStorage.getItem(key), [14, 11]);
    const totalVotes = counts.reduce(function (s, n) { return s + (Number(n) || 0); }, 0) || 1;
    const voted = localStorage.getItem(key + '_voted');

    const canonicalUrl = 'https://bharatlenshq.com/#article/' + encodeURIComponent(a.id);
    const shareUrlEnc = encodeURIComponent(canonicalUrl);
    const shareTxtEnc = encodeURIComponent((a.titleHi || a.title) + ' — Read full verified analysis on BharatLens HQ:');
    const related = state.articles.filter(function (x) {
      return x.id !== a.id && (x.series === a.series || x.category === a.category);
    }).slice(0, 3);

    // Sticky Sidebar Study Notes PDF Purchase Card
    const stickyNotesCardHtml = noteProd
      ? '<div class="notes-purchase-card">' +
          '<span class="notes-card-eyebrow">📄 PRINT-READY A4 STUDY NOTES PDF</span>' +
          '<h3 class="notes-card-title">' + U.esc(noteProd.shortTitle) + '</h3>' +
          '<p class="notes-card-desc">' + U.esc(noteProd.summary) + '</p>' +
          '<ul class="notes-specs-list">' +
            '<li><span>Format</span><strong>' + U.esc(noteProd.pages ? (noteProd.pages + ' A4 Pages PDF') : 'A4 Print-Ready PDF') + '</strong></li>' +
            '<li><span>Exam Focus</span><strong>UPSC GS-II / GS-III + MCQs</strong></li>' +
            '<li><span>Delivery</span><strong>Instant Download + Library</strong></li>' +
          '</ul>' +
          '<div class="notes-price-row">' +
            '<span class="notes-price-now">' + U.esc(U.formatINR(noteProd.priceInr)) + '</span>' +
            (noteProd.mrpInr > noteProd.priceInr ? '<span class="notes-price-mrp">' + U.esc(U.formatINR(noteProd.mrpInr)) + '</span>' : '') +
            (noteProd.discountPct ? '<span class="price-off-badge">' + noteProd.discountPct + '% OFF</span>' : '') +
          '</div>' +
          '<div class="notes-pro-strip">' +
            (noteUnlocked ? '✓ Already Unlocked in Your Digital Library!' : '★ Free for HQ Insider & Pro Research Members') +
          '</div>' +
          '<div class="notes-card-actions">' +
            (noteUnlocked
              ? '<button type="button" class="bl-btn bl-btn--emerald bl-btn--full" onclick="BLStore && BLStore.triggerDigitalDownload(\'' + U.esc(noteProd.id) + '\')">⬇ Download Complete Notes PDF</button>'
              : '<button type="button" class="bl-btn bl-btn--gold bl-btn--full" onclick="BLStore && BLStore.openCheckoutById(\'' + U.esc(noteProd.id) + '\')">Buy Study Notes PDF • ' + U.esc(U.formatINR(noteProd.priceInr)) + ' →</button>') +
            '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm bl-btn--full" onclick="BLStore && BLStore.openProductPreview(\'' + U.esc(noteProd.id) + '\')">👁 Preview 2 Pages Free</button>' +
          '</div>' +
        '</div>'
      : '';

    const tocHtml = (a.sections || []).length
      ? '<div class="reader-toc-card">' +
          '<div class="reader-toc-title">Report Sections</div>' +
          '<ul class="reader-toc-list">' +
            a.sections.map(function (sec, idx) {
              return '<li><a href="javascript:void(0)" onclick="document.getElementById(\'sec-' + idx + '\')?.scrollIntoView({behavior:\'smooth\'})">' + U.esc(sec.heading) + '</a></li>';
            }).join('') +
          '</ul>' +
        '</div>'
      : '';

    const ytBoxHtml = a.ytId
      ? '<div class="yt-short-card">' +
          '<div class="yt-short-frame">' +
            '<iframe src="https://www.youtube.com/embed/' + U.esc(a.ytId) + '" title="' + U.esc(a.title) + '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>' +
          '</div>' +
          '<div class="yt-short-info">' +
            '<span class="bl-pill bl-pill--red" style="width:fit-content;">▶ OFFICIAL 60FPS BHARAT LENS SHORT</span>' +
            '<h3 class="yt-short-title">Watch the Visual Documentary Breakdown on YouTube</h3>' +
            '<p class="yt-short-desc">Prefer a rapid 60-second briefing? Watch our verified animated visual explainer for this exact report on @BharatLens_HQ.</p>' +
            '<div><a class="bl-btn bl-btn--navy" href="https://www.youtube.com/shorts/' + U.esc(a.ytId) + '" target="_blank" rel="noopener">▶ Watch on YouTube Shorts</a></div>' +
          '</div>' +
        '</div>'
      : '';

    const pollHtml = a.poll && Array.isArray(a.poll.options)
      ? '<div class="poll-card">' +
          '<div class="poll-header">' +
            '<span class="bl-pill bl-pill--navy">LIVE READER DEBATE POLL</span>' +
            '<span style="font-size:12px;color:#64748B;font-weight:700;">' + totalVotes + ' votes recorded</span>' +
          '</div>' +
          '<h3 class="poll-question">' + U.esc(a.poll.question) + '</h3>' +
          '<div class="poll-options">' +
            a.poll.options.map(function (opt, idx) {
              const pct = Math.round(((Number(counts[idx]) || 0) / totalVotes) * 100);
              const isSelected = voted === String(idx);
              return '<button type="button" class="poll-option-btn ' + (isSelected ? 'selected' : '') + '" onclick="BLApp.votePoll(\'' + U.esc(a.id) + '\', ' + idx + ')">' +
                '<div class="poll-bar-fill" style="width:' + (voted !== null ? pct : 0) + '%;"></div>' +
                '<span class="poll-option-label">' + U.esc(opt) + (isSelected ? ' ✓' : '') + '</span>' +
                '<span class="poll-option-pct">' + (voted !== null ? (pct + '%') : 'Vote') + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    rv.innerHTML =
      '<div class="reader-breadcrumb">' +
        '<div class="breadcrumb-trail">' +
          '<button type="button" onclick="BLApp.showHome()">← All Reports</button>' +
          '<span>/</span><span>' + U.esc(a.category) + '</span><span>/</span><span>' + U.esc(a.series || 'Report') + '</span>' +
        '</div>' +
        '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLApp.showHome()">← Back to Editorial Desk</button>' +
      '</div>' +

      '<div class="reader-layout">' +
        '<div class="reader-main">' +
          '<header class="reader-header-card">' +
            '<div class="reader-badges-row">' +
              '<span class="badge badge-navy-solid">' + U.esc(a.category) + '</span>' +
              '<span class="badge badge-gold">' + U.esc((a.series || '') + (a.part ? ' • ' + a.part : '')) + '</span>' +
              '<span class="badge">' + U.esc(U.formatDate(a.date)) + ' • ' + U.esc(a.readTime || '5 min read') + '</span>' +
            '</div>' +
            '<h1 class="reader-title">' + U.esc(a.title) + '</h1>' +
            (a.titleHi ? '<div class="reader-hindi-sub">' + U.esc(a.titleHi) + '</div>' : '') +
            '<p class="reader-dek">' + U.esc(a.summary) + '</p>' +
            '<div class="reader-byline-bar">' +
              '<div class="reader-byline-meta"><strong>BharatLens HQ Research Desk</strong> • Verified Primary-Source Briefing</div>' +
              '<div class="reader-share-bar">' +
                '<a class="share-btn share-btn-wa" href="https://api.whatsapp.com/send?text=' + shareTxtEnc + '%20' + shareUrlEnc + '" target="_blank" rel="noopener">Share WhatsApp</a>' +
                '<a class="share-btn share-btn-x" href="https://twitter.com/intent/tweet?text=' + shareTxtEnc + '&url=' + shareUrlEnc + '" target="_blank" rel="noopener">Share on X</a>' +
                '<button type="button" class="share-btn share-btn-copy" onclick="BLApp.copyArticleLink(\'' + U.esc(a.id) + '\')">🔗 Copy Link</button>' +
              '</div>' +
            '</div>' +
          '</header>' +

          '<figure class="reader-figure">' +
            '<img src="' + U.esc(U.safeUrl(a.cover, '/assets/brahmos2.jpg')) + '" alt="' + U.esc(a.title) + '" />' +
            '<figcaption><span>' + U.esc(a.series + ' — ' + a.part) + '</span><span>© BharatLens HQ (bharatlenshq.com)</span></figcaption>' +
          '</figure>' +

          // Structured Data Table-Box for Key Stats
          '<div class="table-box">' +
            '<div class="table-box-header">' +
              '<span class="table-box-title">📊 Verified Key Technical & Strategic Data Matrix</span>' +
              '<span class="badge badge-emerald">Primary-Source Verified</span>' +
            '</div>' +
            '<table class="kv-table">' +
              '<tbody>' +
                (a.keyStats || []).map(function (s) {
                  return '<tr><th>' + U.esc(s.label) + '</th><td>' + U.esc(s.value) + '</td></tr>';
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +

          '<div class="reader-article-body">' +
            (a.sections || []).map(function (sec, idx) {
              return '<section id="sec-' + idx + '"><h2>' + U.esc(sec.heading) + '</h2><p>' + U.esc(sec.body) + '</p></section>';
            }).join('') +
          '</div>' +

          ytBoxHtml +
          pollHtml +

          '<div class="citations-card">' +
            '<h3 class="section-heading">Primary Verified Sources & Citations</h3>' +
            '<ul class="citations-list">' +
              (a.sources || ['BharatLens HQ Primary Research Desk']).map(function (src, i) {
                return '<li class="citation-item"><span class="citation-num">' + (i + 1) + '</span><div class="citation-body"><div class="citation-title">' + U.esc(src) + '</div></div></li>';
              }).join('') +
            '</ul>' +
          '</div>' +

          // Cross-Platform Social Follow Strip
          '<div class="bl-social-strip">' +
            '<div><strong style="color:#0B2545;font-size:14.5px;">Follow BharatLens HQ Across Platforms</strong><div style="font-size:12.5px;color:#64748B;">Daily 60fps Shorts, verified defense threads & geopolitics visual explainers</div></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<a class="bl-btn bl-btn--outline bl-btn--sm" href="' + SOCIALS.youtube + '" target="_blank" rel="noopener">▶ YouTube</a>' +
              '<a class="bl-btn bl-btn--outline bl-btn--sm" href="' + SOCIALS.x + '" target="_blank" rel="noopener">𝕏 Follow @BharatLens_HQ</a>' +
              '<a class="bl-btn bl-btn--outline bl-btn--sm" href="' + SOCIALS.instagram + '" target="_blank" rel="noopener">📷 Instagram</a>' +
              '<a class="bl-btn bl-btn--outline bl-btn--sm" href="' + SOCIALS.facebook + '" target="_blank" rel="noopener">📘 Facebook</a>' +
            '</div>' +
          '</div>' +

          (related.length
            ? '<section class="related-section">' +
                '<h3 class="section-heading">Continue Reading in This Series</h3>' +
                '<div class="related-grid">' +
                  related.map(function (r) {
                    return '<div class="related-card" onclick="BLApp.openArticle(\'' + U.esc(r.id) + '\')">' +
                      '<span class="badge badge-gold" style="width:fit-content;">' + U.esc(r.series + ' • ' + r.part) + '</span>' +
                      '<div class="related-card-title">' + U.esc(r.title) + '</div>' +
                      '<div style="font-size:12px;color:#64748B;margin-top:auto;">' + U.esc(U.formatDate(r.date)) + ' • ' + U.esc(r.readTime || '5 min read') + '</div>' +
                    '</div>';
                  }).join('') +
                '</div>' +
              '</section>'
            : '') +
        '</div>' +

        '<aside class="reader-sidebar">' +
          stickyNotesCardHtml +
          tocHtml +
        '</aside>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // Mobile Navigation Drawer Toggle Helper
  // ---------------------------------------------------------------------------
  function toggleMobileMenu() {
    const drawer = document.getElementById('mobile-nav-drawer');
    if (drawer) drawer.classList.toggle('open');
  }

  // ---------------------------------------------------------------------------
  // PWA Install Prompt & Service Worker Registration
  // ---------------------------------------------------------------------------
  let deferredInstallPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    const btn = document.getElementById('pwa-install-btn');
    if (btn) btn.textContent = '✓ App Installed';
    window.showToast('BharatLens HQ App installed!', 'success');
  });

  async function triggerInstallApp() {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (res && res.outcome === 'accepted') {
        const btn = document.getElementById('pwa-install-btn');
        if (btn) btn.textContent = '✓ App Installed';
      }
      return;
    }
    window.showToast('Install App: Chrome/Edge → Install icon in address bar • Android → ⋮ Menu → Add to Home Screen • iPhone Safari → Share → Add to Home Screen.', 'info');
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  // Public API + Backwards-Compatible Global Functions
  window.BLApp = {
    init: init,
    navigate: navigate,
    openArticle: openArticle,
    showHome: showHome,
    filterCat: filterCat,
    filterSeries: filterSeries,
    setSearch: setSearch,
    renderGrid: renderGrid,
    votePoll: votePoll,
    copyArticleLink: copyArticleLink,
    toggleMobileMenu: toggleMobileMenu,
    triggerInstallApp: triggerInstallApp,
    getArticles: function () { return state.articles.slice(); }
  };

  window.openArticle = openArticle;
  window.showHome = showHome;
  window.filterCat = filterCat;
  window.filterSeries = filterSeries;
  window.renderGrid = renderGrid;
  window.votePoll = votePoll;
  window.triggerInstallApp = triggerInstallApp;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
