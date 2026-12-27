/**
 * BharatLens HQ (https://bharatlenshq.com)
 * Module 3: store-checkout.js
 * BharatLens HQ Store (4 Categories), Interactive 2-Page PDF Preview & Software Live Demo,
 * Tiered Membership Plans + Feature Comparison Table-Box,
 * Donate & Strategic Funding Inquiry Split,
 * Smart Checkout (Hard Copy Indian Courier + Service Brief + Trust Strip + Mandatory Copyright Consent),
 * Real Razorpay Checkout SDK + Honest KYC Sandbox Fallback,
 * and Instant Automated Delivery Confirmation Screen.
 */
(function (window, document) {
  'use strict';

  const U = window.BLUtils;
  const Sync = window.BLStoreSync;

  const SUPPORT_EMAIL = 'contact@bharatlenshq.com';
  const PARTNERSHIPS_EMAIL = 'partnerships@bharatlenshq.com';
  const SAMPLE_PDF_URL = '/notes/BLHQ-SAMPLE-PREVIEW.pdf';
  const TIER_RANK = { free: 0, insider: 1, pro: 2, patron: 3 };

  const CATEGORY_MAP = {
    'soft-digital': 'Soft Digital Products',
    'software': 'Software',
    'hard-copy': 'Hard Copy & Physical Products',
    'misc-services': 'Miscellaneous Services'
  };

  const DEFAULT_PAYMENT_CONFIG = {
    gateway: 'razorpay',
    mode: 'pending_setup',
    razorpayKeyId: '',
    merchantName: 'BharatLens HQ Store',
    merchantDescription: 'Official Digital Notes, Software, Hard Copy Prints & Memberships',
    currency: 'INR',
    supportEmail: SUPPORT_EMAIL,
    themeColor: '#0B2545',
    upiEnabled: true,
    cardsEnabled: true,
    netbankingEnabled: true,
    allowDemoCheckoutUntilLiveKey: true,
    shippingFeeInr: 49,
    freeShippingAboveInr: 499
  };

  const FALLBACK_CATALOG = {
    shippingPolicy: { shippingFeeInr: 49, freeShippingAboveInr: 499, dispatchDays: '2–4 business days', couriers: ['India Post', 'Delhivery', 'DTDC'] },
    categories: [
      { id: 'soft-digital', name: 'Soft Digital Products', icon: '📄' },
      { id: 'software', name: 'Software', icon: '💻' },
      { id: 'hard-copy', name: 'Hard Copy & Physical Products', icon: '📦' },
      { id: 'misc-services', name: 'Miscellaneous Services', icon: '🛠️' }
    ],
    products: [
      {
        id: 'BLHQ-NOTE-BRAHMOS2', title: 'BrahMos-2 Mach 8 Hypersonic — Study Notes PDF',
        category: 'soft-digital', categoryName: 'Soft Digital Products', priceInr: 29, mrpInr: 79,
        fileUrl: '/notes/BLHQ-NOTE-BRAHMOS2.pdf', previewUrl: SAMPLE_PDF_URL, cover: '/assets/brahmos2.jpg',
        includedInTier: 'insider', format: 'A4 Print-Ready PDF (3 Pages)', badge: 'Bestseller Note',
        summary: 'Complete A4 UPSC GS-III & technical study dossier on India\'s Mach 8 scramjet hypersonic cruise missile.',
        highlights: ['Mach 8 physics & radar warning collapse', 'Quad-platform deployment matrix', '4 Prelims MCQs + Mains prompts']
      },
      {
        id: 'BLHQ-FREE-SAMPLE', title: 'BharatLens HQ Sample Study Dossier (Free Preview PDF)',
        category: 'soft-digital', categoryName: 'Soft Digital Products', priceInr: 0, mrpInr: 0, isFree: true,
        fileUrl: SAMPLE_PDF_URL, previewUrl: SAMPLE_PDF_URL, cover: '/assets/icon-512.png',
        includedInTier: 'free', format: 'A4 Print-Ready Sample PDF (2 Pages)', badge: 'FREE Preview',
        summary: 'Inspect our pure-light A4 editorial table-box quality before you buy.',
        highlights: ['100% Free instant download', 'BrahMos-2 & Gaganyaan excerpts', 'Sample UPSC Prelims MCQs']
      }
    ],
    memberships: [
      { id: 'free', name: 'Free Reader', tagline: 'Open-access verified journalism', monthlyInr: 0, yearlyInr: 0, yearlySavingsPct: 0, badge: 'Open Access', hardCopyDiscountPct: 0, perks: ['All web reports & polls', 'Free Sample PDF'] },
      { id: 'insider', name: 'HQ Insider', tagline: 'Best for UPSC & defense learners', monthlyInr: 99, yearlyInr: 899, yearlySavingsPct: 24, badge: 'Most Popular', featured: true, hardCopyDiscountPct: 0, perks: ['All Study Notes PDFs unlocked', 'Early access to series'] },
      { id: 'pro', name: 'HQ Pro Research', tagline: 'Complete digital & software vault', monthlyInr: 249, yearlyInr: 2199, yearlySavingsPct: 26, badge: 'Best Value', hardCopyDiscountPct: 15, perks: ['Everything in HQ Insider', 'All E-Books & Software Templates', '15% off Hard Copy prints'] },
      { id: 'patron', name: 'Institutional / Patron', tagline: 'For libraries, coaching & sponsors', monthlyInr: 999, yearlyInr: 8999, yearlySavingsPct: 25, badge: 'Institutional', hardCopyDiscountPct: 15, freeQuarterlyPrint: true, perks: ['Everything in HQ Pro', 'Free Quarterly Printed Dossier', 'Patron credit & priority consulting'] }
    ]
  };

  const state = {
    catalog: FALLBACK_CATALOG,
    products: [],
    memberships: [],
    paymentConfig: Object.assign({}, DEFAULT_PAYMENT_CONFIG),
    loaded: false,
    activeCategory: 'all',
    searchQuery: '',
    sortBy: 'featured',
    billingCycle: 'monthly', // 'monthly' | 'annual'
    donationAmount: 149,
    donationCustomMode: false,
    demoViewport: 'desktop',
    activeCheckoutContext: null
  };

  let initPromise = null;

  function track(eventType, meta) {
    if (window.BLAnalytics && typeof window.BLAnalytics.trackEvent === 'function') {
      window.BLAnalytics.trackEvent(eventType, meta);
    }
  }

  // ---------------------------------------------------------------------------
  // Normalization Helpers
  // ---------------------------------------------------------------------------
  function normalizeCategorySlug(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (!s || s === 'all') return 'all';
    if (s.includes('software')) return 'software';
    if (s.includes('hard') || s.includes('physical') || s.includes('print')) return 'hard-copy';
    if (s.includes('service') || s.includes('misc')) return 'misc-services';
    return 'soft-digital';
  }

  function normalizeProduct(p) {
    const slug = normalizeCategorySlug(p.category || p.categoryName);
    const catName = p.categoryName || CATEGORY_MAP[slug] || 'Soft Digital Products';
    const price = Number(p.priceInr !== undefined ? p.priceInr : (p.price || 0)) || 0;
    const mrp = Number(p.mrpInr !== undefined ? p.mrpInr : (p.mrp || 0)) || 0;
    const discountPct = p.discountPct !== undefined
      ? Number(p.discountPct)
      : (mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0);

    return Object.assign({}, p, {
      id: p.id || U.generateId('PROD'),
      title: p.title || p.name || 'BharatLens HQ Product',
      shortTitle: p.shortTitle || p.title || p.name || 'BharatLens HQ Product',
      category: slug,
      categoryName: catName,
      priceInr: price,
      price: price,
      mrpInr: mrp,
      mrp: mrp,
      discountPct: discountPct,
      isFree: Boolean(p.isFree || price === 0),
      fileUrl: p.fileUrl || p.downloadUrl || null,
      previewUrl: p.previewUrl || (slug === 'soft-digital' ? SAMPLE_PDF_URL : null),
      cover: p.cover || '/assets/icon-512.png',
      requiresShipping: p.requiresShipping !== undefined ? Boolean(p.requiresShipping) : (slug === 'hard-copy'),
      requiresBrief: p.requiresBrief !== undefined ? Boolean(p.requiresBrief) : (slug === 'misc-services'),
      includedInTier: p.includedInTier || null,
      highlights: Array.isArray(p.highlights) ? p.highlights : (Array.isArray(p.features) ? p.features : []),
      tags: Array.isArray(p.tags) ? p.tags : []
    });
  }

  function isValidRazorpayKey(key) {
    const k = String(key || '').trim();
    if (!/^rzp_(test|live)_[A-Za-z0-9]{8,}$/.test(k)) return false;
    if (/(REPLACE|YOUR|PENDING|PLACEHOLDER|EXAMPLE|XXXX)/i.test(k)) return false;
    return true;
  }

  function getActiveRazorpayKey() {
    const override = Sync.getCustomRazorpayKey();
    if (override) return override;
    return String(state.paymentConfig.razorpayKeyId || '').trim();
  }

  function getRazorpayKeyStatus() {
    const key = getActiveRazorpayKey();
    if (!isValidRazorpayKey(key)) return { ready: false, mode: 'pending_setup', key: '' };
    return {
      ready: true,
      mode: key.startsWith('rzp_live_') ? 'live' : 'test',
      key: key
    };
  }

  // ---------------------------------------------------------------------------
  // Init: Fetch /data/store_catalog.json & /data/payment_config.json + Admin Overrides
  // ---------------------------------------------------------------------------
  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async function () {
      try {
        const res = await fetch('/data/store_catalog.json', { cache: 'no-cache' });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.products)) state.catalog = json;
        }
      } catch (e) {
        console.warn('[BLStore] Falling back to embedded store catalog:', e);
      }

      try {
        const pRes = await fetch('/data/payment_config.json', { cache: 'no-cache' });
        if (pRes.ok) {
          const pJson = await pRes.json();
          state.paymentConfig = Object.assign({}, DEFAULT_PAYMENT_CONFIG, pJson || {});
        }
      } catch (e) {
        console.warn('[BLStore] Using default payment_config fallback.');
      }

      // Apply Admin Panel custom store overrides if present
      const customStoreRaw = localStorage.getItem(Sync.KEYS.CUSTOM_STORE);
      if (customStoreRaw) {
        const parsed = U.safeJsonParse(customStoreRaw, null);
        if (Array.isArray(parsed) && parsed.length) {
          state.catalog.products = parsed;
        } else if (parsed && Array.isArray(parsed.products) && parsed.products.length) {
          state.catalog = Object.assign({}, state.catalog, parsed);
        }
      }

      state.products = (state.catalog.products || []).map(normalizeProduct);
      state.memberships = Array.isArray(state.catalog.memberships) && state.catalog.memberships.length
        ? state.catalog.memberships
        : FALLBACK_CATALOG.memberships;
      state.loaded = true;
      return state;
    })();
    return initPromise;
  }

  function isProductUnlocked(product) {
    if (!product) return false;
    if (product.isFree || product.priceInr <= 0) return true;
    const profile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    if (profile && Array.isArray(profile.unlockedProducts) && profile.unlockedProducts.indexOf(product.id) !== -1) {
      return true;
    }
    const userTier = (window.BLAuth && window.BLAuth.getTier) ? window.BLAuth.getTier() : 'free';
    if (product.includedInTier && TIER_RANK[userTier] !== undefined && TIER_RANK[product.includedInTier] !== undefined) {
      if (TIER_RANK[userTier] >= TIER_RANK[product.includedInTier]) return true;
    }
    return false;
  }

  function getMemberDiscountPct(product) {
    if (!product || !product.requiresShipping) return 0;
    const tier = (window.BLAuth && window.BLAuth.getTier) ? window.BLAuth.getTier() : 'free';
    if (product.memberDiscountPct && product.memberDiscountPct[tier]) {
      return Number(product.memberDiscountPct[tier]) || 0;
    }
    if (tier === 'pro' || tier === 'patron') return 15;
    return 0;
  }

  function getProductById(id) {
    return state.products.find(function (p) { return p.id === id; }) || null;
  }

  function findNoteProductForArticle(article) {
    if (!article) return null;
    if (article.noteProductId) {
      const exact = getProductById(article.noteProductId);
      if (exact) return exact;
    }
    const byArticle = state.products.find(function (p) {
      return p.articleId === article.id || (Array.isArray(p.articleIds) && p.articleIds.indexOf(article.id) !== -1);
    });
    if (byArticle) return byArticle;
    return state.products.find(function (p) { return p.category === 'soft-digital' && !p.isFree; }) || null;
  }

  // ---------------------------------------------------------------------------
  // Digital Download Handler (Direct PDF / Smart Printable Brief Fallback)
  // ---------------------------------------------------------------------------
  function triggerDigitalDownload(productOrId) {
    const product = typeof productOrId === 'string' ? getProductById(productOrId) : productOrId;
    if (!product) return window.showToast('Product file reference not found.', 'warning');

    if (product.fileUrl) {
      const a = document.createElement('a');
      a.href = U.safeUrl(product.fileUrl, SAMPLE_PDF_URL);
      a.download = (product.id || 'BharatLens-HQ') + '.pdf';
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.showToast('Downloading ' + product.shortTitle + '...', 'success');
      return;
    }

    // For Software kits without a static ZIP file yet, generate a verified Delivery & Setup Kit Pack HTML download
    const user = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const htmlPack = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>' + U.esc(product.title) + ' — BharatLens HQ</title>' +
      '<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:800px;margin:32px auto;padding:24px;color:#0F233C;line-height:1.65;}' +
      '.box{border:1px solid #CBD5E1;border-radius:10px;padding:20px;background:#F8FAFD;margin:16px 0;}h1{color:#0B2545;}</style></head><body>' +
      '<h1>' + U.esc(product.title) + '</h1>' +
      '<p><strong>Licensed To:</strong> ' + U.esc((user && user.email) || 'Authorized BharatLens HQ Member') + ' • <strong>SKU:</strong> ' + U.esc(product.id) + '</p>' +
      '<div class="box"><h3>Package Overview & Included Components</h3><p>' + U.esc(product.summary) + '</p><ul>' +
      product.highlights.map(function (h) { return '<li>' + U.esc(h) + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="box"><h3>Single-User Non-Resale License & Support</h3><p>Protected under the Indian Copyright Act, 1957. Redistribution or reselling is prohibited. For full repository zip delivery or setup assistance, email <strong>' + SUPPORT_EMAIL + '</strong> with your Order ID.</p></div>' +
      '</body></html>';
    const blob = new Blob([htmlPack], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = product.id + '-BharatLens-HQ-Package.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.showToast('Downloaded ' + product.shortTitle + ' Delivery Kit!', 'success');
  }

  // ---------------------------------------------------------------------------
  // 1. RENDER STORE VIEW (#store-view)
  // ---------------------------------------------------------------------------
  async function renderStoreView(initialCategory) {
    await init();
    const container = document.getElementById('store-view');
    if (!container) return;

    if (initialCategory !== undefined) {
      state.activeCategory = normalizeCategorySlug(initialCategory);
    }

    const counts = {
      all: state.products.length,
      'soft-digital': state.products.filter(function (p) { return p.category === 'soft-digital'; }).length,
      'software': state.products.filter(function (p) { return p.category === 'software'; }).length,
      'hard-copy': state.products.filter(function (p) { return p.category === 'hard-copy'; }).length,
      'misc-services': state.products.filter(function (p) { return p.category === 'misc-services'; }).length
    };

    const tabs = [
      { id: 'all', label: 'All Products', sub: 'Browse full catalog' },
      { id: 'soft-digital', label: 'Soft Digital Products', sub: 'Analysis Reports & PDFs' },
      { id: 'software', label: 'Software & Kits', sub: 'Templates & Automation' },
      { id: 'hard-copy', label: 'Hard Copy & Prints', sub: 'Pan-India Courier' },
      { id: 'misc-services', label: 'Misc. Services', sub: 'Web & Custom Research' }
    ];

    container.innerHTML =
      '<section class="fk-store-header">' +
        '<div style="background:linear-gradient(90deg,#B45309,#D97706,#B45309);color:#FFF;padding:10px 16px;border-radius:8px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-weight:800;font-size:13.5px;">' +
          '<span>🔥 SPECIAL LAUNCH OFFER: Flat 35% OFF across all Reports, Kits, Printed Dossiers &amp; Memberships!</span>' +
          '<span style="background:rgba(255,255,255,0.2);padding:3px 10px;border-radius:99px;font-size:12px;">⚡ Quick &amp; Very Quick UPI Checkout Active</span>' +
        '</div>' +

        '<div class="fk-top-row">' +
          '<div>' +
            '<span class="eyebrow">OFFICIAL DIGITAL & PRINT STOREFRONT • BHARATLENSHQ.COM</span>' +
            '<h1 class="store-hero-title" style="font-size:26px;margin-top:2px;">BharatLens HQ Store</h1>' +
          '</div>' +
          '<div class="store-trust-strip">' +
            '<span class="store-trust-pill trust-emerald">✓ Instant Digital Delivery</span>' +
            '<span class="store-trust-pill">🔒 Razorpay UPI / Cards</span>' +
            '<span class="store-trust-pill">📦 Pan-India Courier</span>' +
          '</div>' +
        '</div>' +

        '<div class="fk-cat-strip" role="tablist">' +
          tabs.map(function (t) {
            return '<button type="button" class="fk-cat-btn ' + (state.activeCategory === t.id ? 'active' : '') + '" onclick="BLStore.setCategory(\'' + t.id + '\')">' +
              '<span class="fk-cat-name">' + U.esc(t.label) + ' (' + (counts[t.id] || 0) + ')</span>' +
              '<span class="fk-cat-meta">' + U.esc(t.sub) + '</span>' +
            '</button>';
          }).join('') +
        '</div>' +

        '<div class="fk-search-bar">' +
          '<input id="store-search-input" type="search" value="' + U.esc(state.searchQuery) + '" placeholder="Search Notes & Reports by keyword (e.g. BRICS, ISRO, DRDO, UPI, Economy, UPSC, GS-II, GS-III)..." oninput="BLStore.setSearch(this.value)" />' +
          '<select id="store-sort-select" class="store-sort-select" onchange="BLStore.setSort(this.value)" style="padding:10px 12px;border-radius:4px;">' +
            '<option value="featured"' + (state.sortBy === 'featured' ? ' selected' : '') + '>Sort: Featured</option>' +
            '<option value="price-asc"' + (state.sortBy === 'price-asc' ? ' selected' : '') + '>Price: Low to High</option>' +
            '<option value="price-desc"' + (state.sortBy === 'price-desc' ? ' selected' : '') + '>Price: High to Low</option>' +
          '</select>' +
          '<button type="button" class="fk-btn-prev" onclick="BLStore.openProductPreview(\'BLHQ-FREE-SAMPLE\')">👁 2-Page Free Sample</button>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center;">' +
          '<span style="font-size:12px;font-weight:700;color:#64748B;margin-right:4px;">Quick Topics:</span>' +
          ['All', 'Geopolitics', 'Economy', 'ISRO', 'DRDO', 'UPSC', 'PLI', 'Free'].map(function (kw) {
            var qv = kw === 'All' ? '' : kw;
            var isAct = (state.searchQuery || '').toLowerCase() === qv.toLowerCase();
            return '<button type="button" style="padding:4px 10px;border-radius:99px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid ' + (isAct ? '#0B5ED7' : '#CBD5E1') + ';background:' + (isAct ? '#0B5ED7' : '#F8FAFC') + ';color:' + (isAct ? '#fff' : '#334155') + ';" onclick="var inp=document.getElementById(\'store-search-input\');if(inp)inp.value=\'' + qv + '\';BLStore.setSearch(\'' + qv + '\');">' + kw + '</button>';
          }).join('') +
        '</div>' +
      '</section>' +

      '<div id="store-products-grid" class="fk-store-grid"></div>' +
      '<div id="store-lead-banner"></div>';

    renderStoreGrid();

    if (window.BLAnalytics && typeof window.BLAnalytics.renderLeadCaptureBanner === 'function') {
      window.BLAnalytics.renderLeadCaptureBanner('store-lead-banner', {
        source: 'store_page',
        heading: 'Not Ready to Buy Yet? Unlock Our Free 2-Page Study Notes Sample PDF',
        subtitle: 'Get weekly BharatLens HQ strategic dossiers & exclusive member discounts delivered to your inbox.'
      });
    }
  }

  function renderStoreGrid() {
    const grid = document.getElementById('store-products-grid');
    if (!grid) return;

    const q = state.searchQuery.toLowerCase().trim();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    let list = state.products.filter(function (p) {
      const catOk = state.activeCategory === 'all' || p.category === state.activeCategory;
      if (!tokens.length) return catOk;
      const hay = (
        (p.id || '') + ' ' + (p.title || '') + ' ' + (p.shortTitle || '') + ' ' +
        (p.summary || '') + ' ' + (p.categoryName || '') + ' ' + (p.format || '') + ' ' +
        (p.badge || '') + ' ' + (p.tags || []).join(' ') + ' ' + (p.highlights || []).join(' ') + ' ' +
        (Array.isArray(p.articleIds) ? p.articleIds.join(' ') : (p.articleId || '')) + ' ' +
        (p.isFree ? 'free sample' : '')
      ).toLowerCase();
      return catOk && tokens.every(function (t) { return hay.includes(t); });
    });

    if (state.sortBy === 'price-asc') {
      list = list.slice().sort(function (a, b) { return a.priceInr - b.priceInr; });
    } else if (state.sortBy === 'price-desc') {
      list = list.slice().sort(function (a, b) { return b.priceInr - a.priceInr; });
    } else {
      list = list.slice().sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
    }

    if (!list.length) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">' +
          '<div class="empty-state-title">No matching products found</div>' +
          '<div class="empty-state-desc">Try clearing your search query or switching to "All Products".</div>' +
          '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLStore.setCategory(\'all\'); BLStore.setSearch(\'\');">Reset Store Filters</button>' +
        '</div>';
      return;
    }

    grid.innerHTML = list.map(function (p) {
      const unlocked = isProductUnlocked(p);
      const displayTitle = p.shortTitle.replace(/Study Notes/gi, 'Analysis Report');
      const fmtShort = p.category === 'soft-digital' ? 'PDF Report'
        : (p.category === 'software' ? 'Software Kit'
        : (p.category === 'hard-copy' ? 'Hard Copy' : 'Service'));

      const leftAction = p.category === 'soft-digital'
        ? '<button type="button" class="fk-btn-prev" onclick="BLStore.openProductPreview(\'' + U.esc(p.id) + '\')">👁 Preview</button>'
        : (p.category === 'software'
          ? '<button type="button" class="fk-btn-prev" onclick="BLStore.openSoftwareDemo(\'' + U.esc(p.id) + '\')">▶ Demo</button>'
          : '<button type="button" class="fk-btn-prev" onclick="BLStore.openProductById(\'' + U.esc(p.id) + '\')">Details</button>');

      let buyAction = '';
      if (p.isFree) {
        buyAction = '<button type="button" class="bl-btn bl-btn--emerald bl-btn--sm" onclick="BLStore.openCheckoutById(\'' + U.esc(p.id) + '\')">⬇ Free PDF</button>';
      } else if (unlocked && !p.requiresShipping && !p.requiresBrief) {
        buyAction = '<button type="button" class="bl-btn bl-btn--emerald bl-btn--sm" onclick="BLStore.triggerDigitalDownload(\'' + U.esc(p.id) + '\')">⬇ Download</button>';
      } else {
        const lbl = p.requiresShipping ? 'Order Now' : (p.requiresBrief ? 'Book Now' : 'Buy Now');
        buyAction = '<button type="button" class="fk-btn-buy" onclick="BLStore.openCheckoutById(\'' + U.esc(p.id) + '\')">' + lbl + '</button>';
      }

      const delLine = p.requiresShipping
        ? '📦 Courier ₹49 (Free ≥ ₹499)'
        : (p.requiresBrief ? ('⚡ Delivery: ' + (p.turnaround || '24–48 hrs')) : '⚡ Instant Download + Library');

      return '<article class="fk-card">' +
        '<div class="fk-img-stage" onclick="BLStore.openProductById(\'' + U.esc(p.id) + '\')">' +
          '<img src="' + U.esc(U.safeUrl(p.cover, '/assets/icon-512.png')) + '" alt="' + U.esc(displayTitle) + '" loading="lazy" />' +
          (p.badge ? '<span class="fk-tag-top">' + U.esc(p.badge) + '</span>' : '') +
          '<span class="fk-tag-fmt">' + U.esc(fmtShort) + '</span>' +
        '</div>' +
        '<div class="fk-body">' +
          '<div class="fk-cat-mini">' + U.esc(p.categoryName) + '</div>' +
          '<h3 class="fk-title" onclick="BLStore.openProductById(\'' + U.esc(p.id) + '\')">' + U.esc(displayTitle) + '</h3>' +
          '<div class="fk-rating-row">' +
            '<span class="fk-rating-pill">' + U.esc((p.rating || 4.9).toFixed(1)) + ' ★</span>' +
            '<span>(' + U.esc(p.reviewsCount || 28) + ')</span>' +
            '<span class="fk-assured">✓ HQ Verified</span>' +
          '</div>' +
          '<p class="fk-summary">' + U.esc(p.summary) + '</p>' +
          '<div class="fk-price-row">' +
            '<span class="fk-price-now">' + U.esc(U.formatINR(p.priceInr, 'FREE')) + '</span>' +
            (p.mrpInr > p.priceInr ? '<span class="fk-price-mrp">' + U.esc(U.formatINR(p.mrpInr)) + '</span>' : '') +
            (p.discountPct > 0 ? '<span class="fk-price-off">' + p.discountPct + '% off</span>' : '') +
          '</div>' +
          '<div class="fk-delivery">' + U.esc(delLine) + '</div>' +
          '<div class="fk-actions">' + leftAction + buyAction + '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function setCategory(slug) {
    state.activeCategory = normalizeCategorySlug(slug);
    renderStoreView(state.activeCategory);
  }

  function setSearch(q) {
    state.searchQuery = String(q || '');
    renderStoreGrid();
  }

  function setSort(val) {
    state.sortBy = val || 'featured';
    renderStoreGrid();
  }

  // ---------------------------------------------------------------------------
  // Modal Root Helper
  // ---------------------------------------------------------------------------
  function getStoreModalRoot() {
    let root = document.getElementById('store-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'store-modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function closeModal() {
    const root = document.getElementById('store-modal-root');
    if (root) root.innerHTML = '';
    state.activeCheckoutContext = null;
  }

  // ---------------------------------------------------------------------------
  // Product Details Modal (Specs Table-Box + Preview/Demo + Policy Links)
  // ---------------------------------------------------------------------------
  async function openProductById(productId) {
    await init();
    const p = getProductById(productId);
    if (!p) {
      window.showToast('Product not found in store catalog.', 'warning');
      return;
    }

    track('product_view', {
      productId: p.id,
      productTitle: p.shortTitle,
      category: p.categoryName,
      amountInr: p.priceInr
    });

    const unlocked = isProductUnlocked(p);
    const root = getStoreModalRoot();

    const previewCta = p.category === 'soft-digital'
      ? '<button type="button" class="bl-btn bl-btn--outline" onclick="BLStore.openProductPreview(\'' + U.esc(p.id) + '\')">👁 Preview 2 Pages Free</button>'
      : (p.category === 'software'
        ? '<button type="button" class="bl-btn bl-btn--outline" onclick="BLStore.openSoftwareDemo(\'' + U.esc(p.id) + '\')">▶ Interactive Live Demo</button>'
        : '');

    const buyCta = p.isFree
      ? '<button type="button" class="bl-btn bl-btn--emerald" onclick="BLStore.openCheckoutById(\'' + U.esc(p.id) + '\')">⬇ Download Free Now</button>'
      : (unlocked && !p.requiresShipping && !p.requiresBrief
        ? '<button type="button" class="bl-btn bl-btn--emerald" onclick="BLStore.triggerDigitalDownload(\'' + U.esc(p.id) + '\')">⬇ Download from Your Library</button>'
        : '<button type="button" class="bl-btn bl-btn--gold" onclick="BLStore.openCheckoutById(\'' + U.esc(p.id) + '\')">Proceed to Checkout • ' + U.esc(U.formatINR(p.priceInr)) + ' →</button>');

    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--wide" role="dialog" aria-modal="true" aria-labelledby="pdm-modal-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<span class="bl-pill bl-pill--navy" style="margin-bottom:6px;">' + U.esc(p.categoryName) + ' • ' + U.esc(p.id) + '</span>' +
              '<div id="pdm-modal-title" class="bl-modal__title">' + U.esc(p.title) + '</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            '<div class="pdm-top-grid">' +
              '<div class="pdm-visual-box">' +
                '<img src="' + U.esc(U.safeUrl(p.cover, '/assets/icon-512.png')) + '" alt="' + U.esc(p.shortTitle) + '" />' +
              '</div>' +
              '<div class="pdm-info-col">' +
                '<p style="font-size:14px;color:#334155;line-height:1.6;">' + U.esc(p.summary) + '</p>' +
                '<div class="pdm-price-panel">' +
                  '<div class="product-price-row">' +
                    '<span class="price-current">' + U.esc(U.formatINR(p.priceInr, 'FREE')) + '</span>' +
                    (p.mrpInr > p.priceInr ? '<span class="price-mrp">' + U.esc(U.formatINR(p.mrpInr)) + '</span>' : '') +
                    (p.discountPct > 0 ? '<span class="price-off-badge">' + p.discountPct + '% OFF</span>' : '') +
                  '</div>' +
                  '<div style="font-size:12px;color:#475569;">' + U.esc(p.deliveryLabel || 'Instant Delivery') + '</div>' +
                '</div>' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                  buyCta + previewCta +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="pdm-section-label">Structured Product Specifications</div>' +
            '<div class="bl-table-box">' +
              '<table class="bl-table">' +
                '<tbody>' +
                  '<tr><th style="width:36%;">Product Code (SKU)</th><td>' + U.esc(p.id) + '</td></tr>' +
                  '<tr><th>Category</th><td>' + U.esc(p.categoryName) + '</td></tr>' +
                  '<tr><th>Format & Quality</th><td>' + U.esc(p.format || 'Digital Research Package') + '</td></tr>' +
                  (p.pages ? '<tr><th>Length & Size</th><td>' + U.esc(p.pages + ' A4 Pages' + (p.fileSizeKb ? ' (~' + p.fileSizeKb + ' KB)' : '')) + '</td></tr>' : '') +
                  '<tr><th>Delivery & Fulfillment</th><td>' + U.esc(p.requiresShipping ? 'Pan-India Courier (' + (p.dispatchDays || '2–4 business days') + ') via India Post / Delhivery / DTDC • ₹49 (FREE ≥ ₹499)' : (p.requiresBrief ? 'Remote Turnaround: ' + (p.turnaround || '24–48 hrs') : 'Instant Automated Download + Saved to Account Digital Library')) + '</td></tr>' +
                  '<tr><th>License & Copyright</th><td>Single-User Personal/Study License • Non-Resale (Indian Copyright Act, 1957)</td></tr>' +
                '</tbody>' +
              '</table>' +
            '</div>' +

            '<div class="pdm-section-label">What\'s Included Inside</div>' +
            '<div class="pdm-included-grid">' +
              p.highlights.map(function (h) {
                return '<div class="pdm-included-item"><span class="check-mark">✓</span><span>' + U.esc(h) + '</span></div>';
              }).join('') +
            '</div>' +

            '<div class="pdm-delivery-box" style="margin-top:16px;">' +
              '<strong>Verified Policies & Buyer Protection</strong>' +
              'Review our <a href="/refund-policy.html" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;">Refund & Cancellation Policy</a> • ' +
              '<a href="/shipping-policy.html" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;">Shipping & Courier Policy</a> • ' +
              '<a href="/terms-and-conditions.html" target="_blank" rel="noopener" style="font-weight:700;text-decoration:underline;">Terms & Copyright License</a>. ' +
              'Questions? Email <a href="mailto:' + SUPPORT_EMAIL + '" style="font-weight:700;">' + SUPPORT_EMAIL + '</a>.' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // UPGRADE 1A: Interactive 2-Page PDF Preview Modal (Soft Digital Products)
  // ---------------------------------------------------------------------------
  async function openProductPreview(productId) {
    await init();
    const p = getProductById(productId);
    if (!p) return;

    track('preview_opened', {
      productId: p.id,
      productTitle: p.shortTitle,
      category: p.categoryName,
      message: 'PDF 2-Page Preview'
    });

    openPdfPreviewModal({
      id: p.id,
      title: p.shortTitle,
      previewUrl: p.previewUrl || SAMPLE_PDF_URL,
      highlights: p.highlights,
      priceInr: p.priceInr,
      isFree: p.isFree,
      pages: p.pages
    });
  }

  function openPdfPreviewModal(opts) {
    const info = opts || {};
    const pdfSrc = U.safeUrl(info.previewUrl || SAMPLE_PDF_URL, SAMPLE_PDF_URL) + '#page=1&view=FitH';
    const root = getStoreModalRoot();
    const tocList = Array.isArray(info.highlights) && info.highlights.length
      ? '<div class="bl-card" style="padding:14px 16px;margin-bottom:14px;background:#F8FAFD;">' +
          '<div style="font-size:11.5px;font-weight:800;text-transform:uppercase;color:#0B2545;margin-bottom:8px;">Full Dossier Table of Contents & Takeaways</div>' +
          '<ul style="margin-left:18px;font-size:13px;color:#334155;display:flex;flex-direction:column;gap:4px;">' +
            info.highlights.map(function (h) { return '<li>' + U.esc(h) + '</li>'; }).join('') +
          '</ul>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--xl" role="dialog" aria-modal="true" aria-labelledby="pdf-preview-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<span class="bl-pill bl-pill--gold" style="margin-bottom:5px;">👁 FREE 2-PAGE QUALITY PREVIEW</span>' +
              '<div id="pdf-preview-title" class="bl-modal__title">' + U.esc(info.title || 'BharatLens HQ Sample Preview') + '</div>' +
              '<div class="bl-modal__sub">Inspect our pure-light A4 editorial table-box typography & citation depth before purchasing.</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            tocList +
            '<iframe class="bl-pdf-frame" src="' + U.esc(pdfSrc) + '" title="BharatLens HQ PDF 2-Page Preview"></iframe>' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-top:16px;padding-top:14px;border-top:1px solid #E2E8F0;">' +
              '<a class="bl-btn bl-btn--outline bl-btn--sm" href="' + U.esc(info.previewUrl || SAMPLE_PDF_URL) + '" target="_blank" rel="noopener">↗ Open Preview PDF in New Tab</a>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                (info.id && !info.isFree && info.priceInr > 0
                  ? '<button type="button" class="bl-btn bl-btn--gold" onclick="BLStore.openCheckoutById(\'' + U.esc(info.id) + '\')">Unlock Full Study Notes PDF • ' + U.esc(U.formatINR(info.priceInr)) + ' →</button>'
                  : '<a class="bl-btn bl-btn--emerald" href="' + U.esc(info.previewUrl || SAMPLE_PDF_URL) + '" download="BLHQ-SAMPLE-PREVIEW.pdf">⬇ Download Free Sample PDF</a>') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // UPGRADE 1B: Interactive Software Live Demo Modal (Software Category)
  // ---------------------------------------------------------------------------
  async function openSoftwareDemo(productId) {
    await init();
    const p = getProductById(productId);
    if (!p) return;

    track('preview_opened', {
      productId: p.id,
      productTitle: p.shortTitle,
      category: p.categoryName,
      message: 'Interactive Software Live Demo'
    });

    state.demoViewport = 'desktop';
    renderSoftwareDemoModal(p);
  }

  function setDemoViewport(vp, productId) {
    state.demoViewport = vp;
    const p = getProductById(productId);
    if (p) renderSoftwareDemoModal(p);
  }

  function renderSoftwareDemoModal(p) {
    const root = getStoreModalRoot();
    const vp = state.demoViewport || 'desktop';
    const stageClass = vp === 'mobile' ? 'bl-demo-stage bl-demo-stage--mobile'
      : (vp === 'tablet' ? 'bl-demo-stage bl-demo-stage--tablet' : 'bl-demo-stage');

    const gridCols = vp === 'mobile' ? '1fr' : (vp === 'tablet' ? '1fr 1fr' : 'repeat(3, 1fr)');

    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--xl" role="dialog" aria-modal="true" aria-labelledby="sw-demo-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px;">' +
                '<span class="bl-pill bl-pill--emerald">● LIVE INTERACTIVE DEMO MODE</span>' +
                '<span class="bl-pill bl-pill--navy">' + U.esc(p.id) + '</span>' +
              '</div>' +
              '<div id="sw-demo-title" class="bl-modal__title">' + U.esc(p.shortTitle) + '</div>' +
              '<div class="bl-modal__sub">' + U.esc(p.format || 'Zero-Framework HTML5 / CSS3 / JS Kit') + '</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
              '<div style="font-size:12.5px;font-weight:700;color:#475569;">Test Responsive Viewport Preview:</div>' +
              '<div style="display:flex;gap:6px;">' +
                '<button type="button" class="bl-btn bl-btn--sm ' + (vp === 'desktop' ? 'bl-btn--navy' : 'bl-btn--outline') + '" onclick="BLStore.setDemoViewport(\'desktop\', \'' + U.esc(p.id) + '\')">🖥 Desktop</button>' +
                '<button type="button" class="bl-btn bl-btn--sm ' + (vp === 'tablet' ? 'bl-btn--navy' : 'bl-btn--outline') + '" onclick="BLStore.setDemoViewport(\'tablet\', \'' + U.esc(p.id) + '\')">📱 Tablet</button>' +
                '<button type="button" class="bl-btn bl-btn--sm ' + (vp === 'mobile' ? 'bl-btn--navy' : 'bl-btn--outline') + '" onclick="BLStore.setDemoViewport(\'mobile\', \'' + U.esc(p.id) + '\')">📲 Mobile</button>' +
              '</div>' +
            '</div>' +

            '<div class="' + stageClass + '">' +
              '<div class="bl-demo-browser-bar">' +
                '<span class="bl-demo-dot" style="background:#EF4444;"></span>' +
                '<span class="bl-demo-dot" style="background:#F59E0B;"></span>' +
                '<span class="bl-demo-dot" style="background:#10B981;"></span>' +
                '<span style="margin-left:8px;">https://your-domain.com/ • Lighthouse 99/100 • Zero Dependencies</span>' +
              '</div>' +
              '<div style="background:#FFFFFF;border:1px solid #E2E8F0;border-top:3px solid #0B2545;border-radius:10px;padding:16px;margin-bottom:12px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-bottom:1px solid #E2E8F0;padding-bottom:10px;margin-bottom:12px;">' +
                  '<strong style="color:#0B2545;font-size:14px;">' + U.esc(p.shortTitle) + ' — Live Preview</strong>' +
                  '<span class="bl-pill bl-pill--emerald">✓ PWA + SEO JSON-LD Ready</span>' +
                '</div>' +
                '<div style="display:grid;grid-template-columns:' + gridCols + ';gap:10px;">' +
                  '<div style="background:#F8FAFD;border:1px solid #E2E8F0;border-radius:8px;padding:12px;">' +
                    '<div style="font-size:10.5px;font-weight:800;color:#0B5ED7;text-transform:uppercase;">Module 01</div>' +
                    '<div style="font-weight:800;color:#0B2545;font-size:13px;margin:4px 0;">Porcelain Light UI Grid</div>' +
                    '<div style="font-size:11.5px;color:#475569;">Mobile-first semantic CSS tokens with 0 KB framework bloat.</div>' +
                  '</div>' +
                  '<div style="background:#F8FAFD;border:1px solid #E2E8F0;border-radius:8px;padding:12px;">' +
                    '<div style="font-size:10.5px;font-weight:800;color:#D97706;text-transform:uppercase;">Module 02</div>' +
                    '<div style="font-weight:800;color:#0B2545;font-size:13px;margin:4px 0;">JSON-Driven Dynamic Engine</div>' +
                    '<div style="font-size:11.5px;color:#475569;">Update content, cards & filters cleanly without a paid CMS.</div>' +
                  '</div>' +
                  '<div style="background:#F8FAFD;border:1px solid #E2E8F0;border-radius:8px;padding:12px;">' +
                    '<div style="font-size:10.5px;font-weight:800;color:#059669;text-transform:uppercase;">Module 03</div>' +
                    '<div style="font-weight:800;color:#0B2545;font-size:13px;margin:4px 0;">Cloudflare + GitHub Deploy</div>' +
                    '<div style="font-size:11.5px;color:#475569;">Deploy globally with free Strict SSL & sub-second TTFB.</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div class="bl-table-box">' +
              '<table class="bl-table">' +
                '<thead><tr><th>Included Capability</th><th>Specification</th><th>Status</th></tr></thead>' +
                '<tbody>' +
                  p.highlights.map(function (h, i) {
                    return '<tr><td><strong>Feature #' + (i + 1) + '</strong></td><td>' + U.esc(h) + '</td><td><span class="bl-pill bl-pill--emerald">✓ Included</span></td></tr>';
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>' +

            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-top:16px;">' +
              '<div style="font-size:13px;color:#475569;"><strong>Single-User License:</strong> Instant delivery + free access for HQ Pro Research members.</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                '<button type="button" class="bl-btn bl-btn--outline" onclick="BLStore.closeModal()">Close Demo</button>' +
                '<button type="button" class="bl-btn bl-btn--gold" onclick="BLStore.openCheckoutById(\'' + U.esc(p.id) + '\')">Get Full Software Kit • ' + U.esc(U.formatINR(p.priceInr)) + ' →</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // 2. RENDER TIERED MEMBERSHIP VIEW (#membership-view)
  // ---------------------------------------------------------------------------
  async function renderMembershipView() {
    await init();
    const container = document.getElementById('membership-view');
    if (!container) return;

    const currentTier = (window.BLAuth && window.BLAuth.getTier) ? window.BLAuth.getTier() : 'free';
    const isAnnual = state.billingCycle === 'annual';

    const cardsHtml = state.memberships.map(function (m) {
      const amount = isAnnual ? Number(m.yearlyInr || 0) : Number(m.monthlyInr || 0);
      const period = m.id === 'free' ? '/ forever' : (isAnnual ? '/ year' : '/ month');
      const isCurrent = currentTier === m.id;
      const cardCls = 'tier-card' + (m.id === 'pro' ? ' tier-featured' : (m.id === 'patron' ? ' tier-patron' : ''));
      const ribbon = m.id === 'pro' ? 'RECOMMENDED RESEARCH TIER' : (m.featured ? 'MOST POPULAR' : (m.id === 'patron' ? 'INSTITUTIONAL' : ''));

      const ctaBtn = isCurrent
        ? '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" disabled>✓ Current Active Plan</button>'
        : (m.id === 'free'
          ? '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" onclick="BLAuth.openAuthModal(\'signup\')">Create Free Account</button>'
          : '<button type="button" class="bl-btn ' + (m.id === 'pro' ? 'bl-btn--gold' : 'bl-btn--navy') + ' bl-btn--full" onclick="BLStore.openMembershipCheckout(\'' + U.esc(m.id) + '\')">' + U.esc(m.ctaLabel || ('Choose ' + m.name)) + ' • ' + U.esc(U.formatINR(amount)) + '</button>');

      return '<div class="' + cardCls + '">' +
        (ribbon ? '<div class="tier-ribbon">' + U.esc(ribbon) + '</div>' : '') +
        '<div>' +
          '<h3 class="tier-name">' + U.esc(m.name) + '</h3>' +
          '<p class="tier-tagline">' + U.esc(m.tagline) + '</p>' +
          '<div class="tier-price-box">' +
            '<div class="tier-price-line">' +
              '<span class="tier-currency">₹</span>' +
              '<span class="tier-amount">' + U.esc(amount.toLocaleString('en-IN')) + '</span>' +
              '<span class="tier-period">' + period + '</span>' +
            '</div>' +
            '<div class="tier-billed-note">' +
              (m.id === 'free'
                ? 'Always free — no card required'
                : (isAnnual
                  ? 'Billed annually • Save ' + (m.yearlySavingsPct || 25) + '% vs monthly'
                  : 'Or ' + U.formatINR(m.yearlyInr) + '/yr (Save ' + (m.yearlySavingsPct || 25) + '%)')) +
            '</div>' +
          '</div>' +
          '<ul class="tier-features">' +
            (m.perks || []).map(function (pk) {
              return '<li><span class="feat-check">✓</span><span>' + U.esc(pk) + '</span></li>';
            }).join('') +
          '</ul>' +
        '</div>' +
        ctaBtn +
      '</div>';
    }).join('');

    container.innerHTML =
      '<section class="membership-section">' +
        '<div class="membership-hero">' +
          '<span class="eyebrow">INDEPENDENT INDIAN INTELLIGENCE & STUDY VAULT</span>' +
          '<h1 class="section-title" style="margin-top:6px;">BharatLens HQ Memberships</h1>' +
          '<p class="section-subtitle">Unlock every verified Study Notes PDF, E-Book Almanac, Zero-Framework Software Kit, and Pan-India Hard Copy discounts under one research subscription.</p>' +
          '<div class="billing-controls-bar">' +
            '<div class="billing-toggle-group" id="membership-billing-toggle">' +
              '<button type="button" class="billing-toggle-btn ' + (!isAnnual ? 'active' : '') + '" onclick="BLStore.setBillingCycle(\'monthly\')">Monthly Billing</button>' +
              '<button type="button" class="billing-toggle-btn ' + (isAnnual ? 'active' : '') + '" onclick="BLStore.setBillingCycle(\'annual\')">Annual Billing <span class="billing-save-tag">Save ~25%</span></button>' +
            '</div>' +
            '<span class="autopay-badge">🔒 Flexible UPI / Card Renewal • Cancel Anytime</span>' +
          '</div>' +
        '</div>' +

        '<div class="tiers-grid">' + cardsHtml + '</div>' +

        '<div class="membership-matrix-card">' +
          '<div class="section-header" style="margin-bottom:14px;">' +
            '<div>' +
              '<h2 class="section-title" style="font-size:22px;">Institutional Plan Feature Comparison</h2>' +
              '<p class="section-subtitle">Side-by-side breakdown across Study Notes PDFs, E-Books, Software Kits, Hard Copy Prints & Priority Support.</p>' +
            '</div>' +
          '</div>' +
          '<div class="table-box">' +
            '<table class="matrix-table">' +
              '<thead>' +
                '<tr>' +
                  '<th>Benefit / Capability</th>' +
                  '<th>Free Reader</th>' +
                  '<th>HQ Insider</th>' +
                  '<th class="col-featured">HQ Pro Research</th>' +
                  '<th>Institutional Research</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' +
                '<tr><td><strong>Web Reports, Infographics & Live Polls</strong></td><td><span class="matrix-check-yes">✓ Unlimited</span></td><td><span class="matrix-check-yes">✓ Unlimited</span></td><td class="col-featured"><span class="matrix-check-yes">✓ Unlimited</span></td><td><span class="matrix-check-yes">✓ Unlimited</span></td></tr>' +
                '<tr><td><strong>All Article Study Notes PDFs (BrahMos-2, AMCA, Gaganyaan, Trade, UNSC)</strong></td><td>Pay ₹29–₹79 each</td><td><span class="matrix-check-yes">✓ 100% Unlocked</span></td><td class="col-featured"><span class="matrix-check-yes">✓ 100% Unlocked</span></td><td><span class="matrix-check-yes">✓ 100% Unlocked</span></td></tr>' +
                '<tr><td><strong>Digital E-Books & Bharat 2027 Strategic Almanac</strong></td><td><span class="matrix-check-no">—</span></td><td><span class="matrix-check-no">—</span></td><td class="col-featured"><span class="matrix-check-yes">✓ Included Free</span></td><td><span class="matrix-check-yes">✓ Included Free</span></td></tr>' +
                '<tr><td><strong>Software Templates & Creator Automation Kits</strong></td><td><span class="matrix-check-no">—</span></td><td><span class="matrix-check-no">—</span></td><td class="col-featured"><span class="matrix-check-yes">✓ All Kits Free</span></td><td><span class="matrix-check-yes">✓ All Kits Free</span></td></tr>' +
                '<tr><td><strong>Hard Copy Printed Dossiers & Wall Charts Discount</strong></td><td>Standard Price</td><td>Standard Price</td><td class="col-featured"><span class="matrix-check-yes">✓ 15% Member OFF</span></td><td><span class="matrix-check-yes">✓ 15% OFF + Free Quarterly Print</span></td></tr>' +
                '<tr><td><strong>UPI / Card Renewal & Autopay Convenience</strong></td><td>No Billing</td><td>Monthly / Annual</td><td class="col-featured">Monthly / Annual</td><td>Institutional Invoice + Receipt</td></tr>' +
                '<tr><td><strong>Priority Editorial Desk & Custom Research Support</strong></td><td>Standard Email</td><td>Priority Email</td><td class="col-featured">Priority Topic Requests</td><td>Quarterly 1-on-1 Advisory & Credit</td></tr>' +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  function setBillingCycle(cycle) {
    state.billingCycle = cycle === 'annual' ? 'annual' : 'monthly';
    renderMembershipView();
  }

  function openMembershipCheckout(tierId) {
    const plan = state.memberships.find(function (m) { return m.id === tierId; });
    if (!plan) return;
    const isAnnual = state.billingCycle === 'annual';
    const price = isAnnual ? Number(plan.yearlyInr || 0) : Number(plan.monthlyInr || 0);
    openCheckout({
      id: 'MEM-' + plan.id.toUpperCase() + '-' + (isAnnual ? 'YR' : 'MO'),
      tierId: plan.id,
      billingCycle: state.billingCycle,
      title: plan.name + ' Membership (' + (isAnnual ? 'Annual' : 'Monthly') + ')',
      shortTitle: plan.name + ' (' + (isAnnual ? 'Annual' : 'Monthly') + ')',
      category: 'membership',
      categoryName: 'Membership',
      priceInr: price,
      requiresShipping: false,
      requiresBrief: false
    }, 'membership');
  }

  // ---------------------------------------------------------------------------
  // 3. RENDER DONATE & STRATEGIC FUNDING VIEW (#support-view)
  // ---------------------------------------------------------------------------
  async function renderSupportView() {
    if (window.BLApp && window.BLApp.navigate) {
      window.BLApp.navigate('store');
    }
  }


  // 4. SMART CHECKOUT MODAL (openCheckout)
  // ---------------------------------------------------------------------------
  async function openCheckoutById(productId) {
    await init();
    const p = getProductById(productId);
    if (!p) return window.showToast('Product not found.', 'warning');
    openCheckout(p, 'store');
  }

  function openCheckout(item, type) {
    const orderType = type || 'store';
    const price = Number(item.priceInr !== undefined ? item.priceInr : (item.price || 0)) || 0;

    // Free digital products download immediately without payment gate (logged to library if signed in!)
    if (orderType === 'store' && (item.isFree || price <= 0)) {
      completeFreeOrder(item);
      return;
    }

    // 3-TIER CHECKOUT ARCHITECTURE (v2.5 — 27 Dec 2026):
    // - Soft Digital PDFs/Notes: ALWAYS display the 3-Option Selector Modal so user clearly sees & chooses:
    //   1) 🚀 Very Quick Payment (Auto-Selected Default — No Email / No Login -> Auto-Download + On-Screen Link)
    //   2) ⚡ Quick Payment (Name + Email -> Auto-Download + On-Screen Link + Automatic Email from orders@bharatlenshq.com)
    //   3) 🔐 Full All-Access Account (Registration / Signed-In -> Saves to User Dashboard My Account + Email + All Store Categories)
    // - Hard Copy / Software / Services / Memberships: Full Registration (All-Access Account) Mandatory!
    const isSoftDigitalPdf = orderType === 'store' && item.category === 'soft-digital' && !item.requiresShipping && !item.requiresBrief;

    if (isSoftDigitalPdf) {
      renderQuickDigitalCheckoutModal(item, orderType);
      return;
    }

    // All-Access Registered Account Mandatory for Software, Hard Copy, Services & Memberships
    if (orderType !== 'donation' && window.BLAuth && typeof window.BLAuth.requireAuthForCheckout === 'function') {
      const ok = window.BLAuth.requireAuthForCheckout(function () {
        renderCheckoutModal(item, orderType);
      });
      if (!ok) return;
      return;
    }

    renderCheckoutModal(item, orderType);
  }

  function renderQuickDigitalCheckoutModal(item, orderType) {
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    const subtotal = Number(item.priceInr !== undefined ? item.priceInr : (item.price || 0)) || 0;
    const mrp = Number(item.mrpInr !== undefined ? item.mrpInr : (item.mrp || 0)) || 0;
    const discountPct = (authUser && orderType === 'store') ? getMemberDiscountPct(item) : 0;
    const discountInr = Math.round((subtotal * discountPct) / 100);
    const totalInr = Math.max(1, subtotal - discountInr);
    const signedName = (authProfile && authProfile.name) || (authUser && authUser.displayName) || '';
    const signedEmail = (authUser && authUser.email) || '';

    state.activeCheckoutContext = {
      item: item,
      orderType: orderType,
      subtotalInr: subtotal,
      discountPct: discountPct,
      discountInr: discountInr,
      shippingInr: 0,
      totalInr: totalInr,
      customerName: signedName || 'BharatLens Reader',
      customerEmail: signedEmail,
      customerPhone10: (authProfile && authProfile.phone10) || ''
    };

    const root = getStoreModalRoot();
    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--wide" role="dialog" aria-modal="true" aria-labelledby="qchk-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<span class="bl-pill bl-pill--emerald" style="margin-bottom:5px;">CHOOSE YOUR CHECKOUT MODE • 🔥 35% LAUNCH OFFER</span>' +
              '<div id="qchk-title" class="bl-modal__title">' + U.esc(item.shortTitle || item.title) + '</div>' +
              '<div class="bl-modal__sub">' +
                '<strong style="color:#0B2545;font-size:17px;">' + U.esc(U.formatINR(totalInr)) + '</strong>' +
                (mrp > totalInr ? ' <span style="text-decoration:line-through;color:#94A3B8;margin-left:6px;">' + U.esc(U.formatINR(mrp)) + '</span> <span style="color:#059669;font-weight:800;margin-left:4px;">35%+ Discount Active</span>' : '') +
              '</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            // OPTION 1 (AUTO-SELECTED DEFAULT): VERY QUICK PAYMENT
            '<div style="background:#ECFDF5;border:2px solid #059669;border-radius:10px;padding:14px 16px;margin-bottom:12px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
                '<label style="display:flex;align-items:center;gap:8px;font-size:14.5px;font-weight:900;color:#065F46;cursor:pointer;">' +
                  '<input type="radio" name="bl-pay-mode" value="very_quick" checked /> 🚀 1. Very Quick Payment (Default — बिना Email / बिना Login)' +
                '</label>' +
                '<span class="bl-pill bl-pill--emerald" style="font-size:11px;">FASTEST • 1 CLICK</span>' +
              '</div>' +
              '<div style="font-size:12.5px;color:#064E3B;line-height:1.5;margin:0 0 10px 24px;">' +
                '• <strong>Access:</strong> केवल Virtual PDF / Study Notes के लिए।<br/>' +
                '• <strong>Delivery:</strong> कुछ भी टाइप करने की ज़रूरत नहीं — पेमेंट होते ही <strong>PDF अपने आप डाउनलोड (Auto-Download)</strong> होगी और <strong>इसी स्क्रीन पर Download / View बटन</strong> भी मिलेगा।' +
              '</div>' +
              '<button type="button" class="bl-btn bl-btn--emerald bl-btn--full" style="padding:12px 18px;font-size:14.5px;font-weight:800;" onclick="BLStore.executeVeryQuickPayment()">🚀 Very Quick Pay ' + U.esc(U.formatINR(totalInr)) + ' Directly via Razorpay UPI →</button>' +
            '</div>' +

            // OPTION 2: QUICK PAYMENT (NAME + EMAIL -> AUTO EMAIL + ON-SCREEN DOWNLOAD)
            '<div style="background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:10px;padding:14px 16px;margin-bottom:12px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
                '<label style="display:flex;align-items:center;gap:8px;font-size:14.5px;font-weight:800;color:#0B2545;cursor:pointer;">' +
                  '<input type="radio" name="bl-pay-mode" value="quick_email" /> ⚡ 2. Quick Payment (Name + Email — Auto-Email + Download Link)' +
                '</label>' +
                '<span class="bl-pill bl-pill--navy" style="font-size:11px;">NO ACCOUNT NEEDED</span>' +
              '</div>' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:10px;">' +
                '<div class="bl-field" style="margin-bottom:0;">' +
                  '<label class="bl-label" for="qchk-name">Your Name *</label>' +
                  '<input class="bl-input" id="qchk-name" type="text" value="' + U.esc(signedName) + '" placeholder="Enter your name" />' +
                '</div>' +
                '<div class="bl-field" style="margin-bottom:0;">' +
                  '<label class="bl-label" for="qchk-email">Email Address *</label>' +
                  '<input class="bl-input" id="qchk-email" type="email" value="' + U.esc(signedEmail) + '" placeholder="you@example.com" />' +
                '</div>' +
              '</div>' +
              '<ul style="font-size:12px;color:#334155;line-height:1.58;padding-left:20px;margin:0 0 10px 0;">' +
                '<li><strong>Auto-Download + On-Screen Button:</strong> पेमेंट पूरा होते ही PDF ऑटो-डाउनलोड होगी और यहीं पर Download / View बटन दिखेगा।</li>' +
                '<li><strong>Automatic Email Delivery:</strong> आपके ऊपर दिए गए Email पर <code>orders@bharatlenshq.com</code> से सीधे डाउनलोड लिंक व पेमेंट रसीद अपने आप भेजी जाएगी।</li>' +
                '<li><strong>Zero Registration / Zero Mobile Number:</strong> बिना अकाउंट बनाए और बिना मोबाइल नंबर दिए तुरंत सुरक्षित Razorpay UPI पेमेंट।</li>' +
              '</ul>' +
              '<div id="qchk-error" class="bl-alert bl-alert--error" style="display:none;margin-bottom:10px;"></div>' +
              '<button type="button" class="bl-btn bl-btn--navy bl-btn--full" style="padding:11px 18px;font-size:14px;font-weight:800;" onclick="BLStore.executeQuickEmailPayment()">⚡ Quick Pay ' + U.esc(U.formatINR(totalInr)) + ' (With Automatic Email + Download) →</button>' +
            '</div>' +

            // OPTION 3: FULL ALL-ACCESS REGISTRATION / SIGNED-IN DASHBOARD
            '<div style="background:#EFF6FF;border:1.5px solid #93C5FD;border-radius:10px;padding:13px 16px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
                '<label style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:800;color:#1E3A8A;cursor:pointer;">' +
                  '<input type="radio" name="bl-pay-mode" value="full_account" /> 🔐 3. All-Access Registered Account (User Dashboard + Lifetime Library)' +
                '</label>' +
                '<span class="bl-pill bl-pill--gold" style="font-size:11px;">ALL ACCESS</span>' +
              '</div>' +
              '<div style="font-size:12px;color:#1E3A8A;line-height:1.55;margin:0 0 10px 24px;">' +
                '• <strong>Full Store Access:</strong> PDFs + <strong>Hard Copy Printed Dossiers + Software Kits + Custom Services + Memberships</strong> सभी खरीद सकते हैं।<br/>' +
                '• <strong>Permanent User Dashboard:</strong> आपके सभी ऑर्डर और PDF हमेशा के लिए <strong>My Account → Digital Library &amp; Orders</strong> में सेव रहेंगे + Email कॉपी भी मिलेगी।' +
              '</div>' +
              (authUser
                ? '<button type="button" class="bl-btn bl-btn--gold bl-btn--full" style="padding:11px 18px;font-size:13.5px;font-weight:800;" onclick="BLStore.executeRegisteredAccountPayment()">✅ Pay ' + U.esc(U.formatINR(totalInr)) + ' as ' + U.esc(signedEmail) + ' (Save to Dashboard + Email) →</button>'
                : '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" style="padding:10px 16px;font-size:13.5px;font-weight:800;" onclick="BLStore.closeModal(); if(window.BLAuth && window.BLAuth.openAuthModal) window.BLAuth.openAuthModal(\'signup\');">🔐 Register / Sign In for Full All-Access &amp; Dashboard →</button>') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function executeRegisteredAccountPayment() {
    const ctx = state.activeCheckoutContext;
    if (!ctx || !ctx.item) return;
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    if (!authUser) {
      closeModal();
      if (window.BLAuth && window.BLAuth.openAuthModal) window.BLAuth.openAuthModal('signup');
      return;
    }
    closeModal();
    launchInstantDigitalRazorpay(ctx.item, ctx.orderType, ctx.customerName || authUser.displayName || 'BharatLens Member', authUser.email || '');
  }

  function executeVeryQuickPayment() {
    const ctx = state.activeCheckoutContext;
    if (!ctx || !ctx.item) return;
    closeModal();
    launchInstantDigitalRazorpay(ctx.item, ctx.orderType, 'Quick Reader', '');
  }

  function executeQuickEmailPayment() {
    const ctx = state.activeCheckoutContext;
    if (!ctx || !ctx.item) return;
    const nameEl = document.getElementById('qchk-name');
    const emailEl = document.getElementById('qchk-email');
    const errEl = document.getElementById('qchk-error');
    const nm = (nameEl && nameEl.value || '').trim();
    const em = (emailEl && emailEl.value || '').trim();
    if (nm.length < 2) {
      if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Please enter your Name (or use Very Quick Pay above for 0-input checkout).'; }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Please enter a valid Email Address (or use Very Quick Pay above).'; }
      return;
    }
    closeModal();
    launchInstantDigitalRazorpay(ctx.item, ctx.orderType, nm, em);
  }

  function launchInstantDigitalRazorpay(item, orderType, overrideName, overrideEmail) {
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    const subtotal = Number(item.priceInr !== undefined ? item.priceInr : (item.price || 0)) || 0;
    const discountPct = orderType === 'store' ? getMemberDiscountPct(item) : 0;
    const discountInr = Math.round((subtotal * discountPct) / 100);
    const totalInr = Math.max(1, subtotal - discountInr);
    const custName = overrideName || (authProfile && authProfile.name) || (authUser && authUser.displayName) || 'BharatLens Reader';
    const custEmail = overrideEmail !== undefined ? overrideEmail : ((authUser && authUser.email) || '');
    const custPhone10 = (authProfile && authProfile.phone10) || '';

    state.activeCheckoutContext = {
      item: item,
      orderType: orderType,
      subtotalInr: subtotal,
      discountPct: discountPct,
      discountInr: discountInr,
      shippingInr: 0,
      totalInr: totalInr,
      customerName: custName,
      customerEmail: custEmail,
      customerPhone10: custPhone10
    };
    track('checkout_started', {
      productId: item.id,
      productTitle: item.shortTitle || item.title,
      category: item.categoryName || orderType,
      amountInr: totalInr,
      email: custEmail
    });
    executeRazorpayPayment(true);
  }

  async function completeFreeOrder(item) {
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;

    const order = await Sync.recordOrder({
      orderType: 'store',
      itemId: item.id,
      itemTitle: item.shortTitle || item.title,
      category: item.categoryName || 'Soft Digital Products',
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 0,
      paymentMethod: 'free',
      paymentId: 'FREE-CLAIM',
      paymentStatus: 'free',
      deliveryStatus: 'Instant Digital Delivery',
      customerName: (authProfile && authProfile.name) || (authUser && authUser.displayName) || 'Reader',
      customerEmail: (authUser && authUser.email) || ''
    });

    track('order_completed', {
      productId: item.id,
      productTitle: item.shortTitle || item.title,
      category: item.categoryName,
      amountInr: 0,
      message: 'Free Sample Claimed'
    });

    triggerDigitalDownload(item);
    renderOrderConfirmedModal(order, item);
  }

  function renderCheckoutModal(item, orderType) {
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;

    const subtotal = Number(item.priceInr !== undefined ? item.priceInr : (item.price || 0)) || 0;
    const discountPct = orderType === 'store' ? getMemberDiscountPct(item) : 0;
    const discountInr = Math.round((subtotal * discountPct) / 100);
    const afterDiscount = Math.max(0, subtotal - discountInr);

    const shippingCfg = state.catalog.shippingPolicy || { shippingFeeInr: 49, freeShippingAboveInr: 499 };
    const shipFee = Number(item.shippingFeeInr || shippingCfg.shippingFeeInr || 49);
    const freeThreshold = Number(item.freeShippingAboveInr || shippingCfg.freeShippingAboveInr || 499);
    const shippingInr = item.requiresShipping ? (afterDiscount >= freeThreshold ? 0 : shipFee) : 0;
    const totalInr = afterDiscount + shippingInr;

    const shipSaved = (authProfile && authProfile.shippingAddress) || {};
    const custName = item.donorName || (authProfile && authProfile.name) || (authUser && authUser.displayName) || '';
    const custEmail = item.donorEmail || (authUser && authUser.email) || '';
    const custPhone10 = (authProfile && authProfile.phone10) || U.normalizeIndianMobile(shipSaved.phone || '');

    const rzpStatus = getRazorpayKeyStatus();

    state.activeCheckoutContext = {
      item: item,
      orderType: orderType,
      subtotalInr: subtotal,
      discountPct: discountPct,
      discountInr: discountInr,
      shippingInr: shippingInr,
      totalInr: totalInr,
      customerName: custName,
      customerEmail: custEmail,
      customerPhone10: custPhone10
    };

    track('checkout_started', {
      productId: item.id,
      productTitle: item.shortTitle || item.title,
      category: item.categoryName || orderType,
      amountInr: totalInr,
      email: custEmail
    });

    const stateOpts = ['<option value="">Select State / UT *</option>'].concat(
      U.INDIAN_STATES.map(function (st) {
        return '<option value="' + U.esc(st) + '"' + (shipSaved.state === st ? ' selected' : '') + '>' + U.esc(st) + '</option>';
      })
    ).join('');

    const shippingFormHtml = item.requiresShipping
      ? '<div class="shipping-form-box" style="margin:14px 0;">' +
          '<div class="shipping-form-head">' +
            '<h4>📦 Indian Courier Shipping Address (Required for Hard Copy)</h4>' +
            '<span class="bl-pill bl-pill--gold">' + (shippingInr === 0 ? 'FREE Courier' : '₹' + shippingInr + ' Courier') + '</span>' +
          '</div>' +
          '<div class="shipping-grid">' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-name">Recipient Name *</label>' +
              '<input class="bl-input" id="chk-ship-name" type="text" required value="' + U.esc(shipSaved.recipientName || custName) + '" placeholder="Full Name" />' +
            '</div>' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-phone">10-Digit Mobile *</label>' +
              '<div class="bl-input-group">' +
                '<span class="bl-input-prefix">+91</span>' +
                '<input class="bl-input" id="chk-ship-phone" type="tel" required maxlength="10" inputmode="numeric" value="' + U.esc(custPhone10) + '" placeholder="9876543210" />' +
              '</div>' +
            '</div>' +
            '<div class="bl-field span-2" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-line1">Flat / House No., Building, Street & Locality *</label>' +
              '<input class="bl-input" id="chk-ship-line1" type="text" required value="' + U.esc(shipSaved.line1 || '') + '" placeholder="House / Flat No., Street, Area" />' +
            '</div>' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-city">City / District *</label>' +
              '<input class="bl-input" id="chk-ship-city" type="text" required value="' + U.esc(shipSaved.city || '') + '" placeholder="e.g. Bengaluru" />' +
            '</div>' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-state">Indian State / UT *</label>' +
              '<select class="bl-select" id="chk-ship-state" required>' + stateOpts + '</select>' +
            '</div>' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-pin">6-Digit PIN Code *</label>' +
              '<input class="bl-input shipping-pincode-input" id="chk-ship-pin" type="text" required maxlength="6" inputmode="numeric" value="' + U.esc(shipSaved.pin || '') + '" placeholder="560001" />' +
            '</div>' +
            '<div class="bl-field" style="margin-bottom:0;">' +
              '<label class="bl-label" for="chk-ship-landmark">Landmark (Optional)</label>' +
              '<input class="bl-input" id="chk-ship-landmark" type="text" value="' + U.esc(shipSaved.landmark || '') + '" placeholder="Near School / Metro" />' +
            '</div>' +
          '</div>' +
          '<div class="shipping-dispatch-note">Dispatched in 2–4 business days via India Post / Delhivery / DTDC. Shipping is FREE on orders ₹499 & above.</div>' +
        '</div>'
      : '';

    const briefFormHtml = item.requiresBrief
      ? '<div class="bl-card" style="margin:14px 0;background:#F8FAFD;border-top:3px solid #0B5ED7;">' +
          '<h4 style="font-size:14.5px;color:#0B2545;margin-bottom:10px;">🛠️ Project Requirement Brief (Required for Service)</h4>' +
          '<div class="bl-field">' +
            '<label class="bl-label" for="chk-brief-url">Website / Domain / Reference URL (Optional)</label>' +
            '<input class="bl-input" id="chk-brief-url" type="url" placeholder="https://yourwebsite.com" />' +
          '</div>' +
          '<div class="bl-field" style="margin-bottom:0;">' +
            '<label class="bl-label" for="chk-brief-text">Detailed Project Requirements / Error Summary *</label>' +
            '<textarea class="bl-textarea" id="chk-brief-text" rows="3" required minlength="15" placeholder="Describe what you need built, fixed, or researched, along with your preferred timeline..."></textarea>' +
          '</div>' +
        '</div>'
      : '';

    // Honest Payment Gateway Section
    const paymentSectionHtml = rzpStatus.ready
      ? '<div style="margin-top:14px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
            '<span class="bl-pill ' + (rzpStatus.mode === 'live' ? 'bl-pill--emerald' : 'bl-pill--gold') + '">' +
              (rzpStatus.mode === 'live' ? '🔒 RAZORPAY LIVE GATEWAY ACTIVE' : '🧪 RAZORPAY TEST MODE ACTIVE') +
            '</span>' +
            '<span style="font-size:12px;color:#64748B;font-weight:700;">UPI • Cards • NetBanking</span>' +
          '</div>' +
          '<button type="button" id="chk-razorpay-btn" class="bl-btn bl-btn--navy bl-btn--full" style="padding:13px 20px;font-size:15px;" onclick="BLStore.executeRazorpayPayment()">🔒 Pay ' + U.esc(U.formatINR(totalInr)) + ' Securely via Razorpay →</button>' +
        '</div>'
      : '<div class="bl-alert bl-alert--warn" style="margin-top:14px;">' +
          '<div style="font-weight:800;font-size:14px;margin-bottom:5px;">⏳ Razorpay KYC Activation In Progress</div>' +
          '<div style="font-size:12.5px;line-height:1.55;">BharatLens HQ\'s live Razorpay UPI & Card merchant KYC is currently finalizing. <strong>No real payment will be charged on this screen.</strong> Choose either transparent option below:</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr;gap:10px;">' +
          '<button type="button" id="chk-sandbox-btn" class="bl-btn bl-btn--gold bl-btn--full" style="padding:12px 16px;" onclick="BLStore.executeSandboxPreviewOrder()">👁 Preview Order & Free Sample / Demo Sandbox Unlock (₹0 Charged)</button>' +
          '<button type="button" id="chk-email-order-btn" class="bl-btn bl-btn--outline bl-btn--full" style="padding:11px 16px;" onclick="BLStore.executeDirectEmailOrderRequest()">✉ Direct Order Request via ' + SUPPORT_EMAIL + '</button>' +
        '</div>';

    const root = getStoreModalRoot();
    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--wide" role="dialog" aria-modal="true" aria-labelledby="chk-modal-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<span class="bl-pill bl-pill--navy" style="margin-bottom:5px;">SECURE BHARATLENS HQ CHECKOUT</span>' +
              '<div id="chk-modal-title" class="bl-modal__title">' + U.esc(item.shortTitle || item.title) + '</div>' +
              '<div class="bl-modal__sub">' + U.esc(custEmail ? ('Billing Account: ' + custEmail) : 'Guest Contribution Checkout') + '</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            // Order Summary Table-Box
            '<div class="bl-table-box" style="margin-top:0;">' +
              '<table class="bl-table">' +
                '<thead><tr><th>Order Summary Item</th><th style="text-align:right;">Amount (INR)</th></tr></thead>' +
                '<tbody>' +
                  '<tr><td><strong>' + U.esc(item.title) + '</strong><div style="font-size:12px;color:#64748B;">' + U.esc(item.categoryName || orderType) + '</div></td><td style="text-align:right;font-weight:700;">' + U.esc(U.formatINR(subtotal)) + '</td></tr>' +
                  (discountInr > 0 ? '<tr><td style="color:#059669;font-weight:700;">Member Discount (' + discountPct + '% OFF)</td><td style="text-align:right;color:#059669;font-weight:800;">-' + U.esc(U.formatINR(discountInr)) + '</td></tr>' : '') +
                  (item.requiresShipping ? '<tr><td>Pan-India Courier Shipping (India Post / Delhivery / DTDC)</td><td style="text-align:right;font-weight:700;">' + (shippingInr === 0 ? '<span style="color:#059669;">FREE</span>' : U.esc(U.formatINR(shippingInr))) + '</td></tr>' : '') +
                  '<tr style="background:#F8FAFD;"><td><strong style="font-size:15px;color:#0B2545;">Total Payable</strong></td><td style="text-align:right;font-size:17px;font-weight:800;color:#0B2545;">' + U.esc(U.formatINR(totalInr)) + '</td></tr>' +
                '</tbody>' +
              '</table>' +
            '</div>' +

            shippingFormHtml +
            briefFormHtml +

            // Trust & Security Badge Bar (Upgrade 2)
            '<div class="bl-trust-strip">' +
              '<div class="bl-trust-item">🔒 256-Bit Cloudflare SSL</div>' +
              '<div class="bl-trust-item">🛡 Razorpay PCI-DSS Checkout</div>' +
              '<div class="bl-trust-item">⚡ Instant Dashboard & Email Copy</div>' +
              '<div class="bl-trust-item">© Indian Copyright Act, 1957</div>' +
            '</div>' +

            // Mandatory Anti-Resale Copyright & Policy Consent Checkbox (Upgrade 2)
            '<label class="bl-consent-box" id="chk-consent-wrap">' +
              '<input type="checkbox" id="chk-legal-consent" />' +
              '<span>I agree to the <a href="/terms-and-conditions.html" target="_blank" rel="noopener" style="font-weight:800;text-decoration:underline;color:#0B2545;">Terms & Conditions</a>, <strong>Single-User Non-Resale Copyright License</strong> (no redistribution/reselling), and <a href="/refund-policy.html" target="_blank" rel="noopener" style="font-weight:800;text-decoration:underline;color:#0B2545;">Refund Policy</a> (digital downloads are non-refundable once delivered).</span>' +
            '</label>' +

            '<div id="chk-error-box" class="bl-alert bl-alert--error" style="display:none;"></div>' +
            paymentSectionHtml +

            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">' +
              '<span>Official Support: <a href="mailto:' + SUPPORT_EMAIL + '" style="font-weight:700;">' + SUPPORT_EMAIL + '</a></span>' +
              '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" onclick="BLAnalytics && BLAnalytics.openIssueReportModal({productTitle:\'' + U.esc(item.shortTitle || item.title) + '\'})">⚠ Need help? Report Checkout / Delivery Issue</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function showCheckoutError(msg) {
    const box = document.getElementById('chk-error-box');
    if (box) {
      box.style.display = 'block';
      box.textContent = msg;
    }
    window.showToast(msg, 'warning');
  }

  function validateCheckoutInputs() {
    const ctx = state.activeCheckoutContext;
    if (!ctx) return null;

    const box = document.getElementById('chk-error-box');
    if (box) box.style.display = 'none';

    // Mandatory anti-resale copyright & refund consent checkbox
    const consentEl = document.getElementById('chk-legal-consent');
    if (!consentEl || !consentEl.checked) {
      const wrap = document.getElementById('chk-consent-wrap');
      if (wrap) wrap.style.borderColor = '#DC2626';
      showCheckoutError('Please check the mandatory Terms, Single-User Non-Resale Copyright License & Refund Policy box before continuing.');
      if (consentEl) consentEl.focus();
      return null;
    }

    let shippingAddress = null;
    if (ctx.item.requiresShipping) {
      const recipientName = (document.getElementById('chk-ship-name').value || '').trim();
      const phoneRaw = (document.getElementById('chk-ship-phone').value || '').trim();
      const line1 = (document.getElementById('chk-ship-line1').value || '').trim();
      const city = (document.getElementById('chk-ship-city').value || '').trim();
      const stateVal = (document.getElementById('chk-ship-state').value || '').trim();
      const pin = (document.getElementById('chk-ship-pin').value || '').trim();
      const landmark = (document.getElementById('chk-ship-landmark').value || '').trim();

      if (recipientName.length < 2) return showCheckoutError('Please enter the recipient full name.'), null;
      if (!U.isValidIndianMobile(phoneRaw)) return showCheckoutError('Please enter a valid 10-digit Indian mobile number for courier delivery.'), null;
      if (line1.length < 6) return showCheckoutError('Please enter complete Flat/House No. & Street Address.'), null;
      if (city.length < 2) return showCheckoutError('Please enter your City / District.'), null;
      if (!stateVal) return showCheckoutError('Please select your Indian State / UT.'), null;
      if (!U.isValidPin(pin)) return showCheckoutError('Please enter a valid 6-digit Indian PIN code.'), null;

      shippingAddress = {
        recipientName: recipientName,
        phone: U.normalizeIndianMobile(phoneRaw),
        line1: line1,
        city: city,
        state: stateVal,
        pin: pin,
        landmark: landmark
      };

      // Save shipping address to user profile for future 1-click orders
      const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
      if (authUser) {
        Sync.saveUserProfile(authUser.uid, { shippingAddress: shippingAddress }).catch(function () {});
      }
    }

    let serviceBrief = null;
    if (ctx.item.requiresBrief) {
      const urlVal = (document.getElementById('chk-brief-url').value || '').trim();
      const textVal = (document.getElementById('chk-brief-text').value || '').trim();
      if (textVal.length < 15) return showCheckoutError('Please enter a Project Requirement Brief (minimum 15 characters).'), null;
      serviceBrief = { url: urlVal, brief: textVal };
    }

    return { shippingAddress: shippingAddress, serviceBrief: serviceBrief };
  }

  // ---------------------------------------------------------------------------
  // Payment Execution A: Real Razorpay Checkout SDK
  // ---------------------------------------------------------------------------
  function executeRazorpayPayment(skipModalValidation) {
    const validated = skipModalValidation ? { shippingAddress: null, serviceBrief: null } : validateCheckoutInputs();
    if (!validated) return;

    const ctx = state.activeCheckoutContext;
    const rzpStatus = getRazorpayKeyStatus();
    if (!rzpStatus.ready) {
      return showCheckoutError('Razorpay key is not configured yet. Please use Preview/Demo Sandbox or Direct Order Request.');
    }
    if (typeof window.Razorpay !== 'function') {
      track('payment_issue', {
        productId: ctx.item.id,
        productTitle: ctx.item.shortTitle,
        amountInr: ctx.totalInr,
        errorCode: 'RZP_SDK_MISSING',
        message: 'Razorpay checkout.js SDK did not load.'
      });
      return showCheckoutError('Razorpay Checkout SDK could not load. Please check your internet connection or ad-blocker and retry.');
    }

    const pendingOrderId = U.generateId('BLHQ');
    const phonePrefill = (validated.shippingAddress && validated.shippingAddress.phone) || ctx.customerPhone10 || '';
    const isDigital = !ctx.item.requiresShipping && !ctx.item.requiresBrief;

    const options = {
      key: rzpStatus.key,
      amount: Math.round(ctx.totalInr * 100), // INR paise
      currency: 'INR',
      name: state.paymentConfig.merchantName || 'BharatLens HQ Store',
      description: ctx.item.shortTitle || ctx.item.title,
      image: 'https://bharatlenshq.com/assets/icon-192.png',
      prefill: {
        name: ctx.customerName || 'BharatLens Reader',
        email: ctx.customerEmail || 'reader@bharatlenshq.com',
        contact: phonePrefill ? ('+91' + phonePrefill) : ''
      },
      // Skip mobile/email prompt screen for digital products -> jump STRAIGHT to UPI QR / Cards!
      hidden: {
        contact: isDigital,
        email: isDigital || Boolean(ctx.customerEmail)
      },
      readonly: {
        email: Boolean(ctx.customerEmail)
      },
      remember_customer: true,
      notes: {
        order_ref: pendingOrderId,
        product_id: ctx.item.id,
        category: ctx.item.categoryName || ctx.orderType
      },
      theme: { color: state.paymentConfig.themeColor || '#0B2545' },
      handler: async function (response) {
        const paymentId = (response && response.razorpay_payment_id) || '';
        if (!paymentId) {
          track('payment_issue', { productId: ctx.item.id, errorCode: 'NO_PAYMENT_ID', message: 'Razorpay returned empty payment ID.' });
          return showCheckoutError('Payment confirmation ID was missing. Please contact ' + SUPPORT_EMAIL);
        }

        const order = await Sync.recordOrder({
          orderId: pendingOrderId,
          orderType: ctx.orderType,
          tierId: ctx.item.tierId || null,
          billingCycle: ctx.item.billingCycle || null,
          itemId: ctx.item.id,
          itemTitle: ctx.item.shortTitle || ctx.item.title,
          category: ctx.item.categoryName || ctx.orderType,
          subtotalInr: ctx.subtotalInr,
          discountInr: ctx.discountInr,
          shippingInr: ctx.shippingInr,
          totalInr: ctx.totalInr,
          paymentMethod: 'razorpay_' + rzpStatus.mode,
          paymentId: paymentId,
          paymentStatus: 'paid',
          deliveryStatus: ctx.item.requiresShipping
            ? 'Order Confirmed — Packaging for Courier Dispatch'
            : (ctx.item.requiresBrief ? 'Brief Received — Specialist Assigned' : 'Instant Digital Delivery'),
          shippingAddress: validated.shippingAddress,
          serviceBrief: validated.serviceBrief,
          donorNote: ctx.item.donorNote || '',
          customerName: ctx.customerName,
          customerEmail: ctx.customerEmail,
          customerPhone: phonePrefill ? ('+91' + phonePrefill) : ''
        });

        track('order_completed', {
          productId: ctx.item.id,
          productTitle: ctx.item.shortTitle || ctx.item.title,
          category: ctx.item.categoryName || ctx.orderType,
          amountInr: ctx.totalInr,
          email: ctx.customerEmail,
          message: 'Razorpay captured: ' + paymentId
        });

        if (window.BLAuth && window.BLAuth.getUser && window.BLAuth.getUser()) {
          await Sync.loadUserProfile(window.BLAuth.getUser().uid, window.BLAuth.getUser());
          window.BLAuth.updateNavAuthUI();
        }

        // Auto-trigger immediate download for digital products
        if (ctx.orderType === 'store' && !ctx.item.requiresShipping && !ctx.item.requiresBrief) {
          triggerDigitalDownload(ctx.item);
        }

        // Automatic Server-Side PDF Link & Receipt Email via Cloudflare Email Sending (orders@bharatlenshq.com)
        if (ctx.customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ctx.customerEmail)) {
          sendPdfReceiptEmail(ctx.customerEmail, ctx.customerName || 'BharatLens HQ Reader', ctx.item.shortTitle || ctx.item.title, pendingOrderId, paymentId, ctx.totalInr, ctx.item.fileUrl || ctx.item.file || '');
        }

        renderOrderConfirmedModal(order, ctx.item);
      },
      modal: {
        ondismiss: function () {
          track('payment_issue', {
            productId: ctx.item.id,
            productTitle: ctx.item.shortTitle || ctx.item.title,
            amountInr: ctx.totalInr,
            email: ctx.customerEmail,
            errorCode: 'USER_DISMISSED',
            message: 'User closed Razorpay modal before completing payment.'
          });
          window.showToast('Checkout closed — no amount was charged.', 'info');
        }
      }
    };

    try {
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        const errDesc = (resp && resp.error && (resp.error.description || resp.error.reason)) || 'Payment failed at gateway.';
        track('payment_issue', {
          productId: ctx.item.id,
          productTitle: ctx.item.shortTitle || ctx.item.title,
          amountInr: ctx.totalInr,
          email: ctx.customerEmail,
          errorCode: (resp && resp.error && resp.error.code) || 'PAYMENT_FAILED',
          message: errDesc
        });
        showCheckoutError('Payment Failed: ' + errDesc + ' — You can retry or report an issue.');
      });
      rzp.open();
    } catch (err) {
      track('payment_issue', { productId: ctx.item.id, errorCode: 'RZP_OPEN_ERR', message: err && err.message });
      showCheckoutError('Could not launch Razorpay checkout: ' + (err && err.message));
    }
  }

  // ---------------------------------------------------------------------------
  // Payment Execution B: Honest Sandbox Preview Unlock (₹0 Charged)
  // ---------------------------------------------------------------------------
  async function executeSandboxPreviewOrder() {
    const validated = validateCheckoutInputs();
    if (!validated) return;
    const ctx = state.activeCheckoutContext;

    const order = await Sync.recordOrder({
      orderType: ctx.orderType,
      tierId: ctx.item.tierId || null,
      billingCycle: ctx.item.billingCycle || null,
      itemId: ctx.item.id,
      itemTitle: ctx.item.shortTitle || ctx.item.title,
      category: ctx.item.categoryName || ctx.orderType,
      subtotalInr: ctx.subtotalInr,
      discountInr: ctx.discountInr,
      shippingInr: ctx.shippingInr,
      totalInr: 0, // Transparently ₹0 charged in Sandbox Preview
      paymentMethod: 'sandbox_preview',
      paymentId: U.generateId('SANDBOX'),
      paymentStatus: 'sandbox_preview',
      deliveryStatus: ctx.item.requiresShipping
        ? 'Sandbox Preview — No Physical Dispatch'
        : 'Sandbox Preview — Sample Unlocked',
      shippingAddress: validated.shippingAddress,
      serviceBrief: validated.serviceBrief,
      donorNote: ctx.item.donorNote || '',
      customerName: ctx.customerName,
      customerEmail: ctx.customerEmail,
      customerPhone: ctx.customerPhone10 ? ('+91' + ctx.customerPhone10) : ''
    });

    track('order_completed', {
      productId: ctx.item.id,
      productTitle: ctx.item.shortTitle || ctx.item.title,
      category: ctx.item.categoryName || ctx.orderType,
      amountInr: 0,
      email: ctx.customerEmail,
      message: 'Sandbox Preview Unlock (₹0 Charged)'
    });

    if (window.BLAuth && window.BLAuth.getUser && window.BLAuth.getUser()) {
      await Sync.loadUserProfile(window.BLAuth.getUser().uid, window.BLAuth.getUser());
      window.BLAuth.updateNavAuthUI();
    }

    renderOrderConfirmedModal(order, ctx.item);
  }

  // ---------------------------------------------------------------------------
  // Payment Execution C: Direct Order Request via contact@bharatlenshq.com
  // ---------------------------------------------------------------------------
  async function executeDirectEmailOrderRequest() {
    const validated = validateCheckoutInputs();
    if (!validated) return;
    const ctx = state.activeCheckoutContext;

    const order = await Sync.recordOrder({
      orderType: ctx.orderType,
      itemId: ctx.item.id,
      itemTitle: ctx.item.shortTitle || ctx.item.title,
      category: ctx.item.categoryName || ctx.orderType,
      subtotalInr: ctx.subtotalInr,
      discountInr: ctx.discountInr,
      shippingInr: ctx.shippingInr,
      totalInr: ctx.totalInr,
      paymentMethod: 'direct_email_request',
      paymentId: U.generateId('REQ'),
      paymentStatus: 'pending_request',
      deliveryStatus: 'Direct Email Request Submitted',
      shippingAddress: validated.shippingAddress,
      serviceBrief: validated.serviceBrief,
      donorNote: ctx.item.donorNote || '',
      customerName: ctx.customerName,
      customerEmail: ctx.customerEmail,
      customerPhone: ctx.customerPhone10 ? ('+91' + ctx.customerPhone10) : ''
    });

    const shipTxt = validated.shippingAddress
      ? '\nShipping Address:\n' + validated.shippingAddress.recipientName + ' (+91' + validated.shippingAddress.phone + ')\n' +
        validated.shippingAddress.line1 + ', ' + validated.shippingAddress.city + ', ' + validated.shippingAddress.state + ' - ' + validated.shippingAddress.pin
      : '';
    const briefTxt = validated.serviceBrief
      ? '\nProject Brief:\n' + validated.serviceBrief.brief + (validated.serviceBrief.url ? '\nURL: ' + validated.serviceBrief.url : '')
      : '';

    const subject = encodeURIComponent('[Order Request ' + order.orderId + '] ' + order.itemTitle);
    const body = encodeURIComponent(
      'Order Reference: ' + order.orderId + '\n' +
      'Item: ' + order.itemTitle + ' (' + order.itemId + ')\n' +
      'Amount: ' + U.formatINR(order.totalInr) + '\n' +
      'Name: ' + ctx.customerName + '\n' +
      'Email: ' + ctx.customerEmail + shipTxt + briefTxt + '\n\nPlease share UPI / payment confirmation steps to fulfill this order.'
    );
    window.location.href = 'mailto:' + SUPPORT_EMAIL + '?subject=' + subject + '&body=' + body;

    renderOrderConfirmedModal(order, ctx.item);
  }

  function sendPdfReceiptEmail(toEmail, custName, itemTitle, orderId, paymentId, amountInr, fileUrl) {
    return fetch('https://bharatlenshq.com/api/send-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: toEmail,
        name: custName || 'BharatLens HQ Reader',
        itemTitle: itemTitle,
        orderId: orderId,
        paymentId: paymentId,
        amountInr: amountInr,
        fileUrl: fileUrl
      })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res && res.ok) {
        window.showToast('📧 PDF download link & receipt sent to ' + toEmail, 'success');
      } else {
        window.showToast('Could not send email copy — use the instant Download button on screen.', 'warning');
      }
      return res;
    }).catch(function () {
      window.showToast('Email service busy — use the instant Download button on screen.', 'warning');
      return { ok: false };
    });
  }

  function resendOrderEmail(orderId, paymentId, itemTitle, amountInr, fileUrl) {
    const inp = document.getElementById('ord-resend-email');
    const em = (inp && inp.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      return window.showToast('Please enter a valid email address.', 'warning');
    }
    sendPdfReceiptEmail(em, 'BharatLens HQ Reader', itemTitle, orderId, paymentId, amountInr, fileUrl);
  }

  // ---------------------------------------------------------------------------
  // UPGRADE 3: Instant Automated Delivery Confirmation Screen + Print Receipt
  // ---------------------------------------------------------------------------
  function renderOrderConfirmedModal(order, item) {
    const root = getStoreModalRoot();
    const isDigital = order.orderType === 'store' && item && !item.requiresShipping && !item.requiresBrief;
    const isSandbox = order.paymentStatus === 'sandbox_preview';
    const isRequest = order.paymentStatus === 'pending_request';

    const receiptMailSubject = encodeURIComponent('Order Receipt Copy — ' + order.orderId + ' (' + order.itemTitle + ')');
    const receiptMailBody = encodeURIComponent(
      'BharatLens HQ Order Receipt\n' +
      'Order ID: ' + order.orderId + '\n' +
      'Payment Ref: ' + (order.paymentId || 'N/A') + '\n' +
      'Item: ' + order.itemTitle + '\n' +
      'Amount: ' + U.formatINR(order.totalInr, '₹0') + '\n' +
      'Status: ' + order.deliveryStatus + '\n' +
      'Account: ' + (order.customerEmail || 'Guest') + '\n' +
      'Date: ' + U.formatDateTime(order.createdAt)
    );

    const headline = isRequest
      ? 'Order Request Logged — Ready to Email'
      : (isSandbox
        ? 'Sandbox Preview Confirmed — Instant Sample Ready'
        : 'Order Confirmed — Instant Delivery Ready');

    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLStore.closeModal()">' +
        '<div class="bl-modal bl-modal--wide" role="dialog" aria-modal="true" aria-labelledby="ord-conf-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<span class="bl-pill ' + (isSandbox ? 'bl-pill--gold' : 'bl-pill--emerald') + '" style="margin-bottom:5px;">' +
                (isSandbox ? '🧪 SANDBOX PREVIEW • ₹0 CHARGED' : '✓ VERIFIED ORDER CONFIRMATION') +
              '</span>' +
              '<div id="ord-conf-title" class="bl-modal__title">' + U.esc(headline) + '</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLStore.closeModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            // 3-Step Automated Delivery Confirmation Cards
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-bottom:16px;">' +
              '<div class="bl-card" style="padding:14px;background:#ECFDF5;border-color:#A7F3D0;">' +
                '<div style="font-size:11px;font-weight:800;color:#065F46;text-transform:uppercase;">1. Instant File Access</div>' +
                '<div style="font-size:13px;font-weight:700;color:#0B2545;margin-top:4px;">' + (isDigital ? 'Ready for 1-click download below.' : U.esc(order.deliveryStatus)) + '</div>' +
              '</div>' +
              '<div class="bl-card" style="padding:14px;background:#EFF6FF;border-color:#BFDBFE;">' +
                '<div style="font-size:11px;font-weight:800;color:#1E3A8A;text-transform:uppercase;">2. Account Library Sync</div>' +
                '<div style="font-size:13px;font-weight:700;color:#0B2545;margin-top:4px;">Saved to My Account → Digital Library & Orders.</div>' +
              '</div>' +
              '<div class="bl-card" style="padding:14px;background:#F8FAFD;border-color:#CBD5E1;">' +
                '<div style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;">3. Email Delivery Copy</div>' +
                '<div style="font-size:12.5px;font-weight:700;color:#0B2545;margin-top:4px;">' +
                  (order.customerEmail ? ('Auto-sent to ' + U.esc(order.customerEmail)) : 'Optional: Enter email below to get PDF link in inbox.') +
                '</div>' +
              '</div>' +
            '</div>' +
            (isDigital && order.paymentId && String(order.paymentId).indexOf('pay_') === 0
              ? '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;padding:10px 12px;margin-bottom:14px;">' +
                  '<input id="ord-resend-email" class="bl-input" type="email" value="' + U.esc(order.customerEmail || '') + '" placeholder="Send / Resend PDF link to email..." style="flex:1;min-width:200px;margin:0;" />' +
                  '<button type="button" class="bl-btn bl-btn--navy bl-btn--sm" onclick="BLStore.resendOrderEmail(\'' + U.esc(order.orderId) + '\',\'' + U.esc(order.paymentId) + '\',\'' + U.esc(order.itemTitle).replace(/'/g, '') + '\',' + Number(order.totalInr || 0) + ',\'' + U.esc((item && (item.fileUrl || item.file)) || '') + '\')">📧 Send PDF to Email</button>' +
                '</div>'
              : '') +
                '<div style="font-size:13px;font-weight:700;color:#0B2545;margin-top:4px;">Print Receipt PDF or copy via ' + SUPPORT_EMAIL + '.</div>' +
              '</div>' +
            '</div>' +

            '<div class="bl-table-box">' +
              '<table class="bl-table">' +
                '<tbody>' +
                  '<tr><th style="width:34%;">Order ID</th><td><strong>' + U.esc(order.orderId) + '</strong></td></tr>' +
                  '<tr><th>Payment Reference</th><td><code>' + U.esc(order.paymentId || '—') + '</code></td></tr>' +
                  '<tr><th>Item / Plan</th><td>' + U.esc(order.itemTitle) + '</td></tr>' +
                  '<tr><th>Amount Charged</th><td><strong>' + U.esc(U.formatINR(order.totalInr, '₹0')) + '</strong></td></tr>' +
                  '<tr><th>Fulfillment Status</th><td>' + U.esc(order.deliveryStatus) + '</td></tr>' +
                  (order.shippingAddress
                    ? '<tr><th>Courier Shipping Address</th><td>' + U.esc(order.shippingAddress.recipientName + ' (+91' + order.shippingAddress.phone + '), ' + order.shippingAddress.line1 + ', ' + order.shippingAddress.city + ', ' + order.shippingAddress.state + ' – ' + order.shippingAddress.pin) + '</td></tr>'
                    : '') +
                '</tbody>' +
              '</table>' +
            '</div>' +

            '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;">' +
              (isDigital && item
                ? '<button type="button" class="bl-btn bl-btn--emerald" onclick="BLStore.triggerDigitalDownload(\'' + U.esc(item.id) + '\')">⬇ Download File Now</button>'
                : '') +
              '<button type="button" class="bl-btn bl-btn--navy" onclick="BLStore.closeModal(); BLAuth && BLAuth.openAccountDashboard(\'library\');">📚 Open My Account → Digital Library</button>' +
              '<button type="button" class="bl-btn bl-btn--outline" onclick="BLStore.printReceipt(\'' + U.esc(order.orderId) + '\')">🖨 Print / Save Receipt PDF</button>' +
              '<a class="bl-btn bl-btn--ghost" href="mailto:' + SUPPORT_EMAIL + '?subject=' + receiptMailSubject + '&body=' + receiptMailBody + '">✉ Email Receipt Copy</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Refresh store view badges if visible
    if (document.getElementById('store-products-grid')) renderStoreGrid();
  }

  function printReceipt(orderId) {
    const orders = U.safeJsonParse(localStorage.getItem(Sync.KEYS.ORDERS_ALL), []);
    const o = orders.find(function (x) { return x.orderId === orderId; });
    if (!o) return window.showToast('Receipt record not found.', 'warning');

    const win = window.open('', '_blank', 'width=760,height=680');
    if (!win) return window.showToast('Please allow popups to print receipt.', 'warning');

    win.document.write(
      '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Receipt ' + U.esc(o.orderId) + ' — BharatLens HQ</title>' +
      '<style>body{font-family:Segoe UI,Arial,sans-serif;max-width:680px;margin:28px auto;padding:24px;color:#0F233C;}' +
      'h1{color:#0B2545;margin:0 0 6px;}table{width:100%;border-collapse:collapse;margin:18px 0;}th,td{border:1px solid #CBD5E1;padding:10px 12px;text-align:left;font-size:13.5px;}th{background:#F8FAFD;color:#0B2545;}' +
      '.foot{font-size:12px;color:#64748B;margin-top:20px;border-top:1px solid #E2E8F0;padding-top:12px;}</style></head><body>' +
      '<h1>BharatLens HQ — Official Order Receipt</h1>' +
      '<div>https://bharatlenshq.com • Support: ' + SUPPORT_EMAIL + '</div>' +
      '<table><tbody>' +
      '<tr><th>Order ID</th><td>' + U.esc(o.orderId) + '</td></tr>' +
      '<tr><th>Date</th><td>' + U.esc(U.formatDateTime(o.createdAt)) + '</td></tr>' +
      '<tr><th>Customer</th><td>' + U.esc((o.customerName || 'Reader') + (o.customerEmail ? ' (' + o.customerEmail + ')' : '')) + '</td></tr>' +
      '<tr><th>Item / Service</th><td>' + U.esc(o.itemTitle) + ' (' + U.esc(o.category) + ')</td></tr>' +
      '<tr><th>Payment Reference</th><td>' + U.esc(o.paymentId || '—') + ' [' + U.esc(o.paymentStatus) + ']</td></tr>' +
      '<tr><th>Total Paid (INR)</th><td><strong>' + U.esc(U.formatINR(o.totalInr, '₹0')) + '</strong></td></tr>' +
      '<tr><th>Delivery Status</th><td>' + U.esc(o.deliveryStatus) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="foot">© 2026 BharatLens HQ (bharatlenshq.com). Single-User Non-Resale License under Indian Copyright Act, 1957.</div>' +
      '<script>window.onload=function(){window.print();};</script></body></html>'
    );
    win.document.close();
  }

  // Listen to auth changes to update unlocked badges live
  window.addEventListener('bl:authchange', function () {
    if (document.getElementById('store-products-grid')) renderStoreGrid();
    const memView = document.getElementById('membership-view');
    if (memView && memView.style.display !== 'none') renderMembershipView();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  window.BLStore = {
    init: init,
    getProducts: function () { return state.products.slice(); },
    getMemberships: function () { return state.memberships.slice(); },
    getPaymentConfig: function () { return Object.assign({}, state.paymentConfig); },
    getActiveRazorpayKey: getActiveRazorpayKey,
    getRazorpayKeyStatus: getRazorpayKeyStatus,
    getProductById: getProductById,
    findNoteProductForArticle: findNoteProductForArticle,
    isProductUnlocked: isProductUnlocked,
    triggerDigitalDownload: triggerDigitalDownload,
    renderStoreView: renderStoreView,
    renderMembershipView: renderMembershipView,
    renderSupportView: renderSupportView,
    setCategory: setCategory,
    setSearch: setSearch,
    setSort: setSort,
    setBillingCycle: setBillingCycle,
    openProductById: openProductById,
    openProductPreview: openProductPreview,
    openPdfPreviewModal: openPdfPreviewModal,
    openSoftwareDemo: openSoftwareDemo,
    setDemoViewport: setDemoViewport,
    openCheckoutById: openCheckoutById,
    openMembershipCheckout: openMembershipCheckout,
    openCheckout: openCheckout,
    closeModal: closeModal,
    executeRazorpayPayment: executeRazorpayPayment,
    executeVeryQuickPayment: executeVeryQuickPayment,
    executeQuickEmailPayment: executeQuickEmailPayment,
    executeRegisteredAccountPayment: executeRegisteredAccountPayment,
    resendOrderEmail: resendOrderEmail,
    executeSandboxPreviewOrder: executeSandboxPreviewOrder,
    executeDirectEmailOrderRequest: executeDirectEmailOrderRequest,
    printReceipt: printReceipt
  };
})(window, document);
