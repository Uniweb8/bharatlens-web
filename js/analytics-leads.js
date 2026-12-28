/**
 * BharatLens HQ (https://bharatlenshq.com)
 * Module 5: analytics-leads.js
 * Customer Funnel & Issue Analytics Tracker (BLAnalytics),
 * Reusable Email Lead Capture Banner (renderLeadCaptureBanner),
 * Support Issue Quick-Report Modal (contact@bharatlenshq.com only),
 * and Admin Funnel/Leads Aggregator + CSV Exporter.
 */
(function (window, document) {
  'use strict';

  const U = window.BLUtils;
  const Sync = window.BLStoreSync;

  const STORAGE_KEYS = {
    EVENTS: 'blhq_funnel_events',
    LEADS: 'blhq_leads',
    SESSION_ID: 'blhq_session_id'
  };

  const SAMPLE_PDF_URL = '/notes/BLHQ-SAMPLE-PREVIEW.pdf';
  const SUPPORT_EMAIL = 'contact@bharatlenshq.com';

  function getSessionId() {
    let sid = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
    if (!sid) {
      sid = U.generateId('SES');
      try { sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sid); } catch (e) {}
    }
    return sid;
  }

  function readEvents() {
    return U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.EVENTS), []);
  }

  function writeEvents(list) {
    try {
      // Keep most recent 500 events locally to respect storage limits
      localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify((list || []).slice(0, 500)));
    } catch (e) {
      console.warn('[BLAnalytics] Storage write warning:', e);
    }
  }

  function readLeads() {
    return U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.LEADS), []);
  }

  function writeLeads(list) {
    try {
      localStorage.setItem(STORAGE_KEYS.LEADS, JSON.stringify((list || []).slice(0, 1000)));
    } catch (e) {
      console.warn('[BLAnalytics] Leads storage write warning:', e);
    }
  }

  // ---------------------------------------------------------------------------
  // Track Customer Journey Funnel Event
  // Supported eventTypes:
  //   'page_view', 'product_view', 'preview_opened', 'checkout_started',
  //   'payment_issue', 'order_completed', 'lead_captured', 'support_issue'
  // ---------------------------------------------------------------------------
  async function trackEvent(eventType, meta) {
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    const info = meta || {};

    const entry = {
      id: U.generateId('EVT'),
      eventType: String(eventType || 'page_view'),
      sessionId: getSessionId(),
      uid: (authUser && authUser.uid) || null,
      userEmail: info.email || (authUser && authUser.email) || '',
      userName: info.name || (authProfile && authProfile.name) || (authUser && authUser.displayName) || '',
      view: info.view || '',
      productId: info.productId || '',
      productTitle: info.productTitle || '',
      category: info.category || '',
      amountInr: typeof info.amountInr === 'number' ? info.amountInr : null,
      errorCode: info.errorCode || '',
      message: info.message || '',
      urlHash: location.hash || '#home',
      createdAt: new Date().toISOString(),
      syncedToCloud: false
    };

    const all = readEvents();
    all.unshift(entry);
    writeEvents(all);

    // Best-effort Firestore funnel_events sync (never blocks UX if rules restrict)
    if (window.BL_DB) {
      try {
        await window.BL_DB.collection('funnel_events').doc(entry.id).set({
          event: entry.eventType,
          sessionId: entry.sessionId,
          uid: entry.uid,
          email: entry.userEmail || null,
          productId: entry.productId || null,
          category: entry.category || null,
          amountInr: entry.amountInr,
          detail: (entry.message || entry.productTitle || entry.errorCode || entry.urlHash || '').slice(0, 500) || null,
          createdAt: U.serverTimestamp()
        });
        entry.syncedToCloud = true;
        const refreshed = readEvents().map(function (ev) { return ev.id === entry.id ? entry : ev; });
        writeEvents(refreshed);
      } catch (err) {
        // Silent localStorage fallback
      }
    }

    return entry;
  }

  // ---------------------------------------------------------------------------
  // Email Lead Capture System
  // Saves to Firestore `leads` + localStorage `blhq_leads`, logs `lead_captured`,
  // and unlocks Free 2-Page Sample Study Notes PDF (/notes/BLHQ-SAMPLE-PREVIEW.pdf)
  // ---------------------------------------------------------------------------
  async function captureLead(leadData) {
    const email = String((leadData && leadData.email) || '').trim().toLowerCase();
    const name = String((leadData && leadData.name) || '').trim();
    const topic = String((leadData && leadData.topic) || 'All Strategic Briefings').trim();
    const source = String((leadData && leadData.source) || 'website_banner').trim();

    if (!U.isValidEmail(email)) {
      throw new Error('Please enter a valid email address.');
    }

    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const now = new Date().toISOString();
    const existingList = readLeads();
    const existing = existingList.find(function (l) { return l.email === email; });

    const lead = {
      id: (existing && existing.id) || U.generateId('LEAD'),
      email: email,
      name: name || (existing && existing.name) || '',
      topic: topic,
      source: source,
      sampleUnlocked: true,
      uid: (authUser && authUser.uid) || null,
      createdAt: (existing && existing.createdAt) || now,
      updatedAt: now,
      syncedToCloud: false
    };

    const next = existingList.filter(function (l) { return l.email !== email; });
    next.unshift(lead);
    writeLeads(next);

    // Best-effort Firestore `leads` write (graceful fallback if rules restrict)
    if (window.BL_DB) {
      try {
        await window.BL_DB.collection('leads').doc(lead.id).set({
          email: lead.email,
          name: lead.name || null,
          interest: lead.topic || null,
          source: lead.source,
          uid: lead.uid,
          createdAt: U.serverTimestamp()
        });
        lead.syncedToCloud = true;
        writeLeads(readLeads().map(function (l) { return l.id === lead.id ? lead : l; }));
      } catch (err) {
        // Also optionally mirror to inquiries if needed — keep silent local persistence clean
      }
    }

    // Persist to Cloudflare KV-backed Sunday Intelligence Brief + instant Welcome Email (₹0/mo)
    try {
      await fetch('/api/subscribe-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: lead.email, name: lead.name, topic: lead.topic, source: lead.source })
      });
    } catch (cfErr) {
      // Non-blocking fallback
    }

    await trackEvent('lead_captured', {
      email: lead.email,
      name: lead.name,
      category: lead.topic,
      message: 'Captured via ' + source
    });

    return lead;
  }

  // ---------------------------------------------------------------------------
  // Reusable Lead Capture Widget: renderLeadCaptureBanner(containerId, opts)
  // ---------------------------------------------------------------------------
  function renderLeadCaptureBanner(containerId, opts) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const cfg = opts || {};
    const source = cfg.source || containerId;
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    const preEmail = (authUser && authUser.email) || '';
    const preName = (authProfile && authProfile.name) || (authUser && authUser.displayName) || '';
    const formId = 'lead-form-' + containerId;

    el.innerHTML =
      '<div class="bl-lead-banner">' +
        '<div class="bl-lead-grid">' +
          '<div>' +
            '<span class="bl-pill bl-pill--gold" style="margin-bottom:10px;">SUNDAY INTELLIGENCE BRIEF + FREE SAMPLE PDF &amp; CSV</span>' +
            '<h3 style="font-family:var(--font-serif,\'Playfair Display\',serif);font-size:23px;color:#0B2545;line-height:1.25;margin-bottom:8px;">' +
              U.esc(cfg.heading || 'Join the BharatLens Sunday Intelligence Brief (Free)') +
            '</h3>' +
            '<p style="font-size:13.5px;color:#475569;line-height:1.6;">' +
              U.esc(cfg.subtitle || '1 crisp 3-minute verified briefing every Sunday morning + 1 Free Infographic/Dataset + instant unlock of our 2-page Sample Dossier PDF. Zero spam.') +
            '</p>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;font-size:12px;font-weight:700;color:#0B2545;">' +
              '<span>✓ Zero Spam</span>' +
              '<span>✓ Instant Sample PDF Unlock</span>' +
              '<span>✓ Primary-Source Verified</span>' +
            '</div>' +
          '</div>' +
          '<form id="' + U.esc(formId) + '" class="bl-card" style="padding:16px 18px;" onsubmit="BLAnalytics.handleLeadFormSubmit(event, \'' + U.esc(containerId) + '\', \'' + U.esc(source) + '\')">' +
            '<div class="bl-field" style="margin-bottom:10px;">' +
              '<label class="bl-label" for="' + U.esc(formId) + '-email">Email Address *</label>' +
              '<input class="bl-input" id="' + U.esc(formId) + '-email" type="email" required value="' + U.esc(preEmail) + '" placeholder="you@example.com" />' +
            '</div>' +
            '<div class="bl-grid-2" style="gap:10px;">' +
              '<div class="bl-field" style="margin-bottom:10px;">' +
                '<label class="bl-label" for="' + U.esc(formId) + '-name">Name (Optional)</label>' +
                '<input class="bl-input" id="' + U.esc(formId) + '-name" type="text" value="' + U.esc(preName) + '" placeholder="Your name" />' +
              '</div>' +
              '<div class="bl-field" style="margin-bottom:10px;">' +
                '<label class="bl-label" for="' + U.esc(formId) + '-topic">Primary Interest</label>' +
                '<select class="bl-select" id="' + U.esc(formId) + '-topic">' +
                  '<option value="All Strategic Briefings">All Strategic Briefings</option>' +
                  '<option value="ISRO & Spaceflight">ISRO & Spaceflight</option>' +
                  '<option value="Defense & DRDO">Defense & DRDO</option>' +
                  '<option value="Indian Economy & Trade">Indian Economy & Trade</option>' +
                  '<option value="Geopolitics & UPSC Notes">Geopolitics & UPSC Notes</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<button type="submit" class="bl-btn bl-btn--gold bl-btn--full">⬇ Unlock Free 2-Page Sample PDF & Subscribe</button>' +
            '<div id="' + U.esc(formId) + '-result" style="margin-top:10px;"></div>' +
          '</form>' +
        '</div>' +
      '</div>';
  }

  async function handleLeadFormSubmit(event, containerId, source) {
    event.preventDefault();
    const formId = 'lead-form-' + containerId;
    const emailEl = document.getElementById(formId + '-email');
    const nameEl = document.getElementById(formId + '-name');
    const topicEl = document.getElementById(formId + '-topic');
    const resEl = document.getElementById(formId + '-result');

    try {
      const lead = await captureLead({
        email: emailEl ? emailEl.value : '',
        name: nameEl ? nameEl.value : '',
        topic: topicEl ? topicEl.value : 'All Strategic Briefings',
        source: source
      });

      window.showToast('Unlocked! Your Free 2-Page Sample Study Notes PDF is ready.', 'success');

      if (resEl) {
        resEl.innerHTML =
          '<div class="bl-alert bl-alert--success" style="margin-bottom:0;">' +
            '<strong>✓ Subscribed (' + U.esc(lead.email) + ')!</strong> Your Free 2-Page Sample PDF is unlocked:' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
              '<a class="bl-btn bl-btn--emerald bl-btn--sm" href="' + SAMPLE_PDF_URL + '" download="BLHQ-SAMPLE-PREVIEW.pdf">⬇ Download Sample PDF Now</a>' +
              '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLStore && BLStore.openPdfPreviewModal({title:\'BharatLens HQ Free 2-Page Sample\', previewUrl:\'' + SAMPLE_PDF_URL + '\'})">👁 View Inline</button>' +
            '</div>' +
          '</div>';
      }
    } catch (err) {
      window.showToast(err.message || 'Please enter a valid email address.', 'warning');
    }
  }

  // ---------------------------------------------------------------------------
  // Support / Checkout Issue Quick-Report Modal (contact@bharatlenshq.com ONLY)
  // Zero personal WhatsApp or Telegram numbers anywhere.
  // ---------------------------------------------------------------------------
  function getSupportModalRoot() {
    let root = document.getElementById('support-issue-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'support-issue-modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function closeIssueReportModal() {
    const root = document.getElementById('support-issue-modal-root');
    if (root) root.innerHTML = '';
  }

  function openIssueReportModal(context) {
    const ctx = context || {};
    const authUser = window.BLAuth && window.BLAuth.getUser ? window.BLAuth.getUser() : null;
    const authProfile = window.BLAuth && window.BLAuth.getProfile ? window.BLAuth.getProfile() : null;
    const preEmail = ctx.email || (authUser && authUser.email) || '';
    const preName = ctx.name || (authProfile && authProfile.name) || (authUser && authUser.displayName) || '';
    const preItem = ctx.productTitle || ctx.orderId || '';

    const root = getSupportModalRoot();
    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLAnalytics.closeIssueReportModal()">' +
        '<div class="bl-modal" role="dialog" aria-modal="true" aria-labelledby="bl-issue-modal-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<div id="bl-issue-modal-title" class="bl-modal__title">Report Checkout or Delivery Issue</div>' +
              '<div class="bl-modal__sub">Official Support Desk • ' + SUPPORT_EMAIL + ' (Response within 24 business hours)</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close" onclick="BLAnalytics.closeIssueReportModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' +
            '<form id="bl-issue-report-form" onsubmit="BLAnalytics.submitIssueReport(event)">' +
              '<div class="bl-grid-2">' +
                '<div class="bl-field">' +
                  '<label class="bl-label" for="iss-name">Your Name *</label>' +
                  '<input class="bl-input" id="iss-name" type="text" required value="' + U.esc(preName) + '" placeholder="Full Name" />' +
                '</div>' +
                '<div class="bl-field">' +
                  '<label class="bl-label" for="iss-email">Email Address *</label>' +
                  '<input class="bl-input" id="iss-email" type="email" required value="' + U.esc(preEmail) + '" placeholder="you@example.com" />' +
                '</div>' +
              '</div>' +
              '<div class="bl-grid-2">' +
                '<div class="bl-field">' +
                  '<label class="bl-label" for="iss-type">Issue Category *</label>' +
                  '<select class="bl-select" id="iss-type">' +
                    '<option value="Checkout / Razorpay Payment Issue">Checkout / Razorpay Payment Issue</option>' +
                    '<option value="PDF / Digital Download Access">PDF / Digital Download Access</option>' +
                    '<option value="Hard Copy Shipping / Courier Query">Hard Copy Shipping / Courier Query</option>' +
                    '<option value="Membership Billing / Account">Membership Billing / Account</option>' +
                    '<option value="Other Support Issue">Other Support Issue</option>' +
                  '</select>' +
                '</div>' +
                '<div class="bl-field">' +
                  '<label class="bl-label" for="iss-ref">Product / Order ID (Optional)</label>' +
                  '<input class="bl-input" id="iss-ref" type="text" value="' + U.esc(preItem) + '" placeholder="e.g. BLHQ-20261225-XXXX" />' +
                '</div>' +
              '</div>' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="iss-msg">Describe What Happened *</label>' +
                '<textarea class="bl-textarea" id="iss-msg" rows="4" required minlength="10" placeholder="Please share any error message, payment ID, or delivery issue..."></textarea>' +
              '</div>' +
              '<button type="submit" class="bl-btn bl-btn--navy bl-btn--full">Log Issue Ticket & Prepare Official Email →</button>' +
              '<p style="font-size:11.5px;color:#64748B;margin-top:10px;text-align:center;">All BharatLens HQ customer support is handled exclusively via official email <strong>' + SUPPORT_EMAIL + '</strong> for verifiable written resolution.</p>' +
            '</form>' +
            '<div id="bl-issue-confirmation" style="display:none;"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  async function submitIssueReport(event) {
    event.preventDefault();
    const name = (document.getElementById('iss-name').value || '').trim();
    const email = (document.getElementById('iss-email').value || '').trim();
    const issueType = (document.getElementById('iss-type').value || 'Support Issue').trim();
    const ref = (document.getElementById('iss-ref').value || '').trim();
    const msg = (document.getElementById('iss-msg').value || '').trim();

    if (!U.isValidEmail(email)) return window.showToast('Please enter a valid email address.', 'warning');

    const ticketId = U.generateId('TKT');
    const fullMessage = (ref ? '[Ref: ' + ref + '] ' : '') + msg;

    await trackEvent('support_issue', {
      email: email,
      name: name,
      productTitle: ref,
      category: issueType,
      errorCode: ticketId,
      message: fullMessage
    });

    // Also record in Firestore inquiries collection (whitelisted schema) for official written ticket logging
    await Sync.recordInquiry({
      id: ticketId,
      name: name,
      email: email,
      partnershipType: 'Support: ' + issueType,
      proposalBrief: fullMessage
    });

    const mailSubject = encodeURIComponent('[' + ticketId + '] ' + issueType + ' — BharatLens HQ Support');
    const mailBody = encodeURIComponent(
      'Ticket ID: ' + ticketId + '\n' +
      'Name: ' + name + '\n' +
      'Email: ' + email + '\n' +
      'Category: ' + issueType + '\n' +
      (ref ? 'Order / Item Ref: ' + ref + '\n' : '') +
      '\nDetails:\n' + msg
    );
    const mailtoHref = 'mailto:' + SUPPORT_EMAIL + '?subject=' + mailSubject + '&body=' + mailBody;

    const formEl = document.getElementById('bl-issue-report-form');
    const confEl = document.getElementById('bl-issue-confirmation');
    if (formEl) formEl.style.display = 'none';
    if (confEl) {
      confEl.style.display = 'block';
      confEl.innerHTML =
        '<div class="bl-alert bl-alert--success">' +
          '<strong>✓ Issue Ticket Logged: ' + U.esc(ticketId) + '</strong><br>' +
          'Our support desk has recorded your issue. You can also send a direct email copy to <strong>' + SUPPORT_EMAIL + '</strong> for fastest response.' +
        '</div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
          '<a class="bl-btn bl-btn--navy" href="' + mailtoHref + '">✉ Open Pre-Filled Support Email</a>' +
          '<button type="button" class="bl-btn bl-btn--outline" onclick="BLUtils.copyText(\'' + U.esc(ticketId) + '\', \'Ticket ID copied!\')">Copy Ticket ID</button>' +
          '<button type="button" class="bl-btn bl-btn--ghost" onclick="BLAnalytics.closeIssueReportModal()">Close</button>' +
        '</div>';
    }
    window.showToast('Support issue logged (' + ticketId + ').', 'success');
  }

  // ---------------------------------------------------------------------------
  // Admin Funnel & Leads Analytics Aggregator + CSV Export
  // ---------------------------------------------------------------------------
  function getFunnelSummary(eventsOverride) {
    const events = Array.isArray(eventsOverride) ? eventsOverride : readEvents();
    const counts = {
      page_view: 0,
      product_view: 0,
      preview_opened: 0,
      checkout_started: 0,
      order_completed: 0,
      payment_issue: 0,
      lead_captured: 0,
      support_issue: 0
    };
    events.forEach(function (ev) {
      if (counts[ev.eventType] !== undefined) counts[ev.eventType] += 1;
    });

    const checkoutToOrderPct = counts.checkout_started > 0
      ? ((counts.order_completed / counts.checkout_started) * 100).toFixed(1)
      : '0.0';
    const viewToCheckoutPct = counts.product_view > 0
      ? ((counts.checkout_started / counts.product_view) * 100).toFixed(1)
      : '0.0';
    const overallConvPct = counts.page_view > 0
      ? ((counts.order_completed / counts.page_view) * 100).toFixed(1)
      : '0.0';

    const issues = events.filter(function (ev) {
      return ev.eventType === 'payment_issue' || ev.eventType === 'support_issue' || ev.eventType === 'checkout_started';
    });

    return {
      counts: counts,
      checkoutToOrderPct: checkoutToOrderPct,
      viewToCheckoutPct: viewToCheckoutPct,
      overallConvPct: overallConvPct,
      issues: issues,
      totalEvents: events.length
    };
  }

  async function loadAllAnalyticsForAdmin() {
    const eventMap = {};
    readEvents().forEach(function (e) { eventMap[e.id] = e; });
    const leadMap = {};
    readLeads().forEach(function (l) { leadMap[l.email || l.id] = l; });

    if (window.BL_DB) {
      try {
        const evSnap = await window.BL_DB.collection('funnel_events').limit(250).get();
        evSnap.forEach(function (doc) {
          const d = doc.data() || {};
          eventMap[doc.id] = Object.assign({ id: doc.id }, d, { createdAt: U.toIso(d.createdAt), syncedToCloud: true });
        });
      } catch (e) {}
      try {
        const ldSnap = await window.BL_DB.collection('leads').limit(250).get();
        ldSnap.forEach(function (doc) {
          const d = doc.data() || {};
          const key = d.email || doc.id;
          leadMap[key] = Object.assign({ id: doc.id }, d, { createdAt: U.toIso(d.createdAt), syncedToCloud: true });
        });
      } catch (e) {}
    }

    const events = Object.keys(eventMap).map(function (k) { return eventMap[k]; }).sort(function (a, b) {
      return (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0);
    });
    const leads = Object.keys(leadMap).map(function (k) { return leadMap[k]; }).sort(function (a, b) {
      return (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0);
    });

    return {
      events: events,
      leads: leads,
      summary: getFunnelSummary(events)
    };
  }

  function exportLeadsCSV(leadsOverride) {
    const leads = Array.isArray(leadsOverride) ? leadsOverride : readLeads();
    if (!leads.length) {
      window.showToast('No captured email leads to export yet.', 'warning');
      return;
    }
    const headers = ['Lead ID', 'Email', 'Name', 'Topic Interest', 'Source', 'Captured Date'];
    const rows = leads.map(function (l) {
      return [
        U.csvEscape(l.id),
        U.csvEscape(l.email),
        U.csvEscape(l.name || ''),
        U.csvEscape(l.topic || ''),
        U.csvEscape(l.source || ''),
        U.csvEscape(l.createdAt || '')
      ].join(',');
    });
    const csv = [headers.join(',')].concat(rows).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bharatlens-hq-email-leads-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.showToast('Exported ' + leads.length + ' leads to CSV!', 'success');
  }

  window.BLAnalytics = {
    STORAGE_KEYS: STORAGE_KEYS,
    SAMPLE_PDF_URL: SAMPLE_PDF_URL,
    trackEvent: trackEvent,
    captureLead: captureLead,
    renderLeadCaptureBanner: renderLeadCaptureBanner,
    handleLeadFormSubmit: handleLeadFormSubmit,
    openIssueReportModal: openIssueReportModal,
    closeIssueReportModal: closeIssueReportModal,
    submitIssueReport: submitIssueReport,
    getEvents: readEvents,
    getLeads: readLeads,
    getFunnelSummary: getFunnelSummary,
    loadAllAnalyticsForAdmin: loadAllAnalyticsForAdmin,
    exportLeadsCSV: exportLeadsCSV
  };
})(window, document);
