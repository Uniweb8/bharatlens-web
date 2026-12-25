/**
 * BharatLens HQ (https://bharatlenshq.com)
 * Module 1: firebase-init.js
 * Initializes Firebase v10 compat (project-golden-star-2026),
 * strict firestore.rules-compliant offline-first sync (BLStoreSync),
 * shared utilities (BLUtils), and global toast notifications (showToast).
 */
(function (window, document) {
  'use strict';

  // Exact Live Firebase Web Config (project-golden-star-2026)
  const BL_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBvFmPTTkhcs5mfEP8ns2VSVYdCZvdIKmk',
    authDomain: 'project-golden-star-2026.firebaseapp.com',
    projectId: 'project-golden-star-2026',
    storageBucket: 'project-golden-star-2026.firebasestorage.app',
    messagingSenderId: '767066613406',
    appId: '1:767066613406:web:51e86290206f5d566fd8f'
  };

  window.BL_FIREBASE_CONFIG = BL_FIREBASE_CONFIG;
  window.BL_FIREBASE_READY = false;
  window.BL_APP = null;
  window.BL_AUTH = null;
  window.BL_DB = null;

  try {
    if (typeof window.firebase !== 'undefined') {
      const app = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(BL_FIREBASE_CONFIG);

      window.BL_APP = app;
      if (typeof window.firebase.auth === 'function') {
        window.BL_AUTH = window.firebase.auth();
        try {
          window.BL_AUTH.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
        } catch (persistErr) {
          // Ignore in restricted storage modes
        }
      }
      if (typeof window.firebase.firestore === 'function') {
        window.BL_DB = window.firebase.firestore();
      }
      window.BL_FIREBASE_READY = Boolean(window.BL_AUTH && window.BL_DB);
    }
  } catch (initErr) {
    console.warn('[BharatLens HQ] Firebase initialized in local fallback mode:', initErr && initErr.message);
  }

  // ---------------------------------------------------------------------------
  // Shared Utilities (BLUtils)
  // ---------------------------------------------------------------------------
  const INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu', 'Delhi (NCT)',
    'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
  ];

  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url, fallback) {
    const fb = fallback || '#';
    if (!url || typeof url !== 'string') return fb;
    const trimmed = url.trim();
    if (/^(https?:\/\/|mailto:|\/|#)/i.test(trimmed)) return trimmed;
    return fb;
  }

  function formatINR(amount, zeroLabel) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      return zeroLabel !== undefined ? zeroLabel : 'FREE';
    }
    try {
      return '₹' + Math.round(num).toLocaleString('en-IN');
    } catch (e) {
      return '₹' + Math.round(num);
    }
  }

  function formatDate(val) {
    if (!val) return '—';
    try {
      let d;
      if (typeof val === 'object' && typeof val.toDate === 'function') {
        d = val.toDate();
      } else if (typeof val === 'object' && typeof val.seconds === 'number') {
        d = new Date(val.seconds * 1000);
      } else {
        d = new Date(val);
      }
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch (e) {
      return String(val);
    }
  }

  function formatDateTime(val) {
    if (!val) return '—';
    try {
      const d = (typeof val === 'object' && typeof val.toDate === 'function')
        ? val.toDate()
        : new Date(val);
      if (isNaN(d.getTime())) return String(val);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return String(val);
    }
  }

  function normalizeIndianMobile(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
  }

  function isValidIndianMobile(raw) {
    return /^[6-9]\d{9}$/.test(normalizeIndianMobile(raw));
  }

  function isValidPin(raw) {
    return /^[1-9]\d{5}$/.test(String(raw || '').trim());
  }

  function isValidEmail(raw) {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(String(raw || '').trim());
  }

  function generateId(prefix) {
    const now = new Date();
    const ymd = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('');
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let rand = '';
    for (let i = 0; i < 4; i++) {
      rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return (prefix || 'BLHQ') + '-' + ymd + '-' + rand;
  }

  function copyText(text, successMsg) {
    const val = String(text || '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(function () {
        window.showToast(successMsg || 'Copied to clipboard', 'success');
      }).catch(function () {
        fallbackCopy(val, successMsg);
      });
    } else {
      fallbackCopy(val, successMsg);
    }
  }

  function fallbackCopy(val, successMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      window.showToast(successMsg || 'Copied to clipboard', 'success');
    } catch (e) {
      window.showToast('Copy failed — please copy manually.', 'warning');
    }
  }

  function getInitials(name, email) {
    const src = (name || '').trim() || (email || 'BL').split('@')[0];
    const parts = src.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return src.slice(0, 2).toUpperCase() || 'BL';
  }

  function safeJsonParse(str, fallback) {
    try {
      return str ? JSON.parse(str) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function serverTimestamp() {
    if (window.firebase && window.firebase.firestore && window.firebase.firestore.FieldValue) {
      return window.firebase.firestore.FieldValue.serverTimestamp();
    }
    return new Date();
  }

  function toIso(val) {
    if (!val) return new Date().toISOString();
    if (typeof val === 'string') return val;
    if (typeof val === 'object' && typeof val.toDate === 'function') {
      return val.toDate().toISOString();
    }
    if (typeof val === 'object' && typeof val.seconds === 'number') {
      return new Date(val.seconds * 1000).toISOString();
    }
    try {
      return new Date(val).toISOString();
    } catch (e) {
      return new Date().toISOString();
    }
  }

  function csvEscape(val) {
    const s = String(val === null || val === undefined ? '' : val);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  window.BLUtils = {
    INDIAN_STATES: INDIAN_STATES,
    esc: esc,
    safeUrl: safeUrl,
    formatINR: formatINR,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    normalizeIndianMobile: normalizeIndianMobile,
    isValidIndianMobile: isValidIndianMobile,
    isValidPin: isValidPin,
    isValidEmail: isValidEmail,
    generateId: generateId,
    copyText: copyText,
    getInitials: getInitials,
    safeJsonParse: safeJsonParse,
    serverTimestamp: serverTimestamp,
    toIso: toIso,
    csvEscape: csvEscape
  };

  // ---------------------------------------------------------------------------
  // Scoped Light-Porcelain Runtime UI Styles (Fallback + Modal/Demo/Lead polish)
  // ---------------------------------------------------------------------------
  function injectRuntimeStyles() {
    if (document.getElementById('bl-js-components-css')) return;
    const style = document.createElement('style');
    style.id = 'bl-js-components-css';
    style.textContent = `
      /* BharatLens HQ Runtime Component Styles (Light Porcelain Compatibility Layer) */
      #bl-toast-container {
        position: fixed;
        bottom: 22px;
        right: 22px;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 400px;
        width: calc(100vw - 32px);
        pointer-events: none;
      }
      .bl-toast {
        pointer-events: auto;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        background: var(--bg-surface, #FFFFFF);
        color: var(--text-primary, #0B2545);
        border: 1px solid var(--border-strong, #CBD5E1);
        border-left: 4px solid var(--navy, #0B2545);
        border-radius: 12px;
        padding: 13px 15px;
        box-shadow: 0 14px 32px rgba(11, 37, 69, 0.14);
        font-size: 13.5px;
        font-weight: 600;
        line-height: 1.45;
        animation: blToastIn 0.24s ease both;
      }
      .bl-toast--success { border-left-color: #059669; background: #ECFDF5; color: #065F46; }
      .bl-toast--warning { border-left-color: #D97706; background: #FFFBEB; color: #78350F; }
      .bl-toast--error   { border-left-color: #DC2626; background: #FEF2F2; color: #7F1D1D; }
      .bl-toast--info    { border-left-color: #0B5ED7; background: #FFFFFF; color: #0B2545; }
      .bl-toast__close {
        margin-left: auto;
        background: transparent;
        border: none;
        color: inherit;
        opacity: 0.65;
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        padding: 0 3px;
      }
      .bl-toast__close:hover { opacity: 1; }
      @keyframes blToastIn {
        from { opacity: 0; transform: translateY(10px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      /* Modals */
      .bl-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 9500;
        background: rgba(11, 37, 69, 0.5);
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
        overflow-y: auto;
        animation: blFadeIn 0.18s ease;
      }
      @keyframes blFadeIn { from { opacity: 0; } to { opacity: 1; } }
      .bl-modal {
        background: var(--bg-surface, #FFFFFF);
        color: var(--text-primary, #0F233C);
        border: 1px solid var(--border-strong, #CBD5E1);
        border-radius: 16px;
        width: 100%;
        max-width: 540px;
        max-height: calc(100vh - 36px);
        overflow-y: auto;
        box-shadow: 0 24px 60px rgba(11, 37, 69, 0.24);
        position: relative;
      }
      .bl-modal--wide { max-width: 720px; }
      .bl-modal--xl   { max-width: 920px; }
      .bl-modal::before {
        content: '';
        display: block;
        height: 3px;
        width: 100%;
        background: var(--accent-bar, linear-gradient(90deg, #0B2545 0%, #0B5ED7 65%, #D97706 100%));
      }
      .bl-modal__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px;
        padding: 18px 22px 14px;
        border-bottom: 1px solid var(--border-light, #E2E8F0);
        background: var(--bg-subtle, #F8FAFD);
      }
      .bl-modal__title {
        font-family: var(--font-serif, 'Playfair Display', Georgia, serif);
        font-size: 21px;
        font-weight: 700;
        color: var(--navy, #0B2545);
        line-height: 1.24;
      }
      .bl-modal__sub {
        font-size: 12.5px;
        color: var(--text-secondary, #475569);
        margin-top: 3px;
      }
      .bl-modal__close {
        background: #FFFFFF;
        border: 1px solid var(--border-strong, #CBD5E1);
        color: #334155;
        width: 34px;
        height: 34px;
        border-radius: 8px;
        font-size: 19px;
        cursor: pointer;
        flex-shrink: 0;
        display: grid;
        place-items: center;
      }
      .bl-modal__close:hover { background: #FEF2F2; border-color: #FECACA; color: #DC2626; }
      .bl-modal__body { padding: 20px 22px 24px; }

      /* Institutional Table-Box */
      .bl-table-box {
        width: 100%;
        overflow-x: auto;
        border: 1px solid var(--border-light, #E2E8F0);
        border-radius: 12px;
        background: #FFFFFF;
        margin: 12px 0;
        box-shadow: 0 1px 3px rgba(15, 35, 60, 0.04);
      }
      .bl-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 13.5px;
        text-align: left;
        font-variant-numeric: tabular-nums;
      }
      .bl-table th {
        background: var(--bg-subtle, #F8FAFD);
        color: var(--navy, #0B2545);
        font-weight: 800;
        font-size: 11.5px;
        text-transform: uppercase;
        letter-spacing: 0.45px;
        padding: 10px 14px;
        border-bottom: 1.5px solid var(--border-strong, #CBD5E1);
        white-space: nowrap;
      }
      .bl-table td {
        padding: 11px 14px;
        border-bottom: 1px solid var(--border-light, #E2E8F0);
        color: var(--text-body, #1E293B);
        vertical-align: top;
      }
      .bl-table tr:last-child td { border-bottom: none; }
      .bl-table tbody tr:hover td { background: var(--bg-hover, #F1F5FB); }

      /* Buttons & Pills */
      .bl-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 9px 17px;
        border-radius: 8px;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        border: 1px solid transparent;
        transition: all 0.16s ease;
        font-family: inherit;
        text-decoration: none;
        line-height: 1.2;
        white-space: nowrap;
      }
      .bl-btn:disabled { opacity: 0.55; cursor: not-allowed; }
      .bl-btn--navy { background: var(--navy, #0B2545); color: #FFFFFF; }
      .bl-btn--navy:hover:not(:disabled) { background: var(--navy-hover, #133663); color: #FFFFFF; transform: translateY(-1px); }
      .bl-btn--blue { background: var(--blue, #0B5ED7); color: #FFFFFF; }
      .bl-btn--blue:hover:not(:disabled) { background: var(--blue-hover, #094DB2); color: #FFFFFF; transform: translateY(-1px); }
      .bl-btn--gold { background: var(--gold-bright, #D97706); color: #FFFFFF; box-shadow: 0 2px 8px rgba(217, 119, 6, 0.22); }
      .bl-btn--gold:hover:not(:disabled) { background: var(--gold, #B45309); color: #FFFFFF; transform: translateY(-1px); }
      .bl-btn--emerald { background: var(--emerald, #059669); color: #FFFFFF; }
      .bl-btn--emerald:hover:not(:disabled) { background: var(--emerald-hover, #047857); color: #FFFFFF; transform: translateY(-1px); }
      .bl-btn--outline { background: #FFFFFF; color: var(--navy, #0B2545); border-color: var(--border-strong, #CBD5E1); }
      .bl-btn--outline:hover:not(:disabled) { background: var(--bg-hover, #F1F5FB); border-color: var(--navy, #0B2545); }
      .bl-btn--ghost { background: var(--bg-subtle, #F8FAFD); color: var(--text-secondary, #475569); border-color: var(--border-light, #E2E8F0); }
      .bl-btn--ghost:hover:not(:disabled) { background: var(--bg-muted, #EEF2F8); color: var(--navy, #0B2545); }
      .bl-btn--danger { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
      .bl-btn--danger:hover:not(:disabled) { background: #FEE2E2; }
      .bl-btn--sm { padding: 7px 12px; font-size: 12.5px; border-radius: 7px; }
      .bl-btn--full { width: 100%; }

      .bl-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 10px;
        border-radius: 99px;
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.25px;
      }
      .bl-pill--navy { background: #EFF4FA; color: #0B2545; border: 1px solid #C5D4E8; }
      .bl-pill--gold { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
      .bl-pill--emerald { background: #ECFDF5; color: #059669; border: 1px solid #A7F3D0; }
      .bl-pill--red { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; }
      .bl-pill--slate { background: #F1F5F9; color: #475569; border: 1px solid #E2E8F0; }

      /* Form Controls */
      .bl-field { margin-bottom: 13px; }
      .bl-label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        color: var(--text-secondary, #475569);
        text-transform: uppercase;
        letter-spacing: 0.03em;
        margin-bottom: 5px;
      }
      .bl-input, .bl-select, .bl-textarea {
        width: 100%;
        padding: 9px 12px;
        border: 1px solid var(--border-strong, #CBD5E1);
        border-radius: 8px;
        font-size: 14px;
        font-family: inherit;
        background: #FFFFFF;
        color: var(--text-primary, #0F233C);
      }
      .bl-input:focus, .bl-select:focus, .bl-textarea:focus {
        outline: none;
        border-color: var(--blue, #0B5ED7);
        box-shadow: 0 0 0 3px rgba(11, 94, 215, 0.11);
      }
      .bl-input-group { display: flex; align-items: stretch; }
      .bl-input-prefix {
        display: flex;
        align-items: center;
        padding: 0 11px;
        background: var(--bg-subtle, #F8FAFD);
        border: 1px solid var(--border-strong, #CBD5E1);
        border-right: none;
        border-radius: 8px 0 0 8px;
        font-weight: 800;
        font-size: 13px;
        color: var(--navy, #0B2545);
      }
      .bl-input-group .bl-input { border-radius: 0 8px 8px 0; }
      .bl-pass-wrap { position: relative; }
      .bl-pass-wrap .bl-input { padding-right: 64px; }
      .bl-pass-toggle {
        position: absolute;
        right: 7px;
        top: 50%;
        transform: translateY(-50%);
        background: var(--bg-subtle, #F8FAFD);
        border: 1px solid var(--border-light, #E2E8F0);
        color: #334155;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 8px;
        border-radius: 6px;
        cursor: pointer;
      }
      .bl-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .bl-alert {
        padding: 11px 14px;
        border-radius: 10px;
        font-size: 13px;
        line-height: 1.5;
        margin-bottom: 14px;
        border: 1px solid;
      }
      .bl-alert--info    { background: #EFF6FF; border-color: #BFDBFE; color: #1E3A8A; }
      .bl-alert--warn    { background: #FFFBEB; border-color: #FDE68A; color: #92400E; }
      .bl-alert--error   { background: #FEF2F2; border-color: #FECACA; color: #991B1B; }
      .bl-alert--success { background: #ECFDF5; border-color: #A7F3D0; color: #065F46; }

      .bl-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        border-bottom: 1.5px solid var(--border-light, #E2E8F0);
        padding-bottom: 10px;
        margin-bottom: 18px;
      }
      .bl-tab-btn {
        background: var(--bg-subtle, #F8FAFD);
        border: 1px solid var(--border-light, #E2E8F0);
        color: var(--text-secondary, #475569);
        padding: 8px 15px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .bl-tab-btn.active { background: var(--navy, #0B2545); color: #FFFFFF; border-color: var(--navy, #0B2545); }

      .bl-card {
        background: var(--bg-surface, #FFFFFF);
        border: 1px solid var(--border-light, #E2E8F0);
        border-radius: 14px;
        padding: 20px 22px;
        box-shadow: var(--shadow-xs, 0 1px 3px rgba(15, 35, 60, 0.04));
      }
      .bl-divider {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 14px 0;
        color: #64748B;
        font-size: 11.5px;
        font-weight: 800;
        text-transform: uppercase;
      }
      .bl-divider::before, .bl-divider::after { content: ''; flex: 1; height: 1px; background: #E2E8F0; }

      /* Navbar Auth Slot */
      .bl-nav-auth { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .bl-user-chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: var(--bg-surface, #FFFFFF);
        border: 1px solid var(--border-strong, #CBD5E1);
        color: var(--navy, #0B2545);
        padding: 4px 11px 4px 5px;
        border-radius: 99px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .bl-user-chip:hover { border-color: var(--navy, #0B2545); background: var(--bg-hover, #F1F5FB); }
      .bl-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: var(--navy, #0B2545);
        color: #FFFFFF;
        font-size: 11px;
        font-weight: 800;
        display: grid;
        place-items: center;
      }

      /* Trust Strip & Consent Box in Checkout */
      .bl-trust-strip {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        padding: 12px;
        border-radius: 10px;
        background: var(--bg-subtle, #F8FAFD);
        border: 1px solid var(--border-light, #E2E8F0);
        margin: 12px 0;
      }
      .bl-trust-item {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11.5px;
        font-weight: 700;
        color: var(--navy, #0B2545);
      }
      .bl-consent-box {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px 14px;
        border-radius: 10px;
        background: #FFFBEB;
        border: 1.5px solid #FDE68A;
        margin: 14px 0;
        font-size: 12.5px;
        color: #78350F;
        line-height: 1.5;
      }
      .bl-consent-box input[type="checkbox"] {
        width: 18px;
        height: 18px;
        margin-top: 2px;
        accent-color: #0B2545;
        cursor: pointer;
        flex-shrink: 0;
      }

      /* PDF Preview Frame & Interactive Software Demo Stage */
      .bl-pdf-frame {
        width: 100%;
        height: 440px;
        border: 1px solid var(--border-strong, #CBD5E1);
        border-radius: 10px;
        background: #F1F5F9;
      }
      .bl-demo-stage {
        border: 1.5px solid var(--border-strong, #CBD5E1);
        border-radius: 12px;
        background: var(--bg-canvas, #F5F7FB);
        padding: 16px;
        margin: 12px 0;
        transition: max-width 0.25s ease;
        margin-left: auto;
        margin-right: auto;
      }
      .bl-demo-stage--tablet { max-width: 560px; }
      .bl-demo-stage--mobile { max-width: 340px; }
      .bl-demo-browser-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 7px 12px;
        background: #FFFFFF;
        border: 1px solid var(--border-light, #E2E8F0);
        border-radius: 8px;
        margin-bottom: 12px;
        font-size: 11.5px;
        color: #64748B;
        font-family: var(--font-mono, monospace);
      }
      .bl-demo-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }

      /* Lead Capture Banner */
      .bl-lead-banner {
        background: linear-gradient(125deg, #FFFFFF 0%, #F8FAFD 55%, #EFF6FF 100%);
        border: 1.5px solid var(--navy-border, #C5D4E8);
        border-top: 3px solid var(--gold-bright, #D97706);
        border-radius: 16px;
        padding: 24px 26px;
        margin: 26px 0;
        box-shadow: var(--shadow-sm, 0 4px 14px rgba(15, 35, 60, 0.055));
      }
      .bl-lead-grid {
        display: grid;
        grid-template-columns: 1.15fr 1fr;
        gap: 22px;
        align-items: center;
      }

      /* Social Follow Strip */
      .bl-social-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        padding: 18px 20px;
        background: var(--bg-surface, #FFFFFF);
        border: 1px solid var(--border-light, #E2E8F0);
        border-radius: 14px;
        align-items: center;
        justify-content: space-between;
      }

      @media (max-width: 780px) {
        .bl-grid-2, .bl-trust-strip, .bl-lead-grid { grid-template-columns: 1fr; }
        .bl-pdf-frame { height: 340px; }
      }
    `;
    document.head.appendChild(style);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectRuntimeStyles);
  } else {
    injectRuntimeStyles();
  }

  // ---------------------------------------------------------------------------
  // Global Toast Notification Helper: window.showToast(msg, type)
  // Supports both #toast-box (from 06-policies-modals.css) & floating stack
  // ---------------------------------------------------------------------------
  let toastBoxTimer = null;

  function getToastContainer() {
    let el = document.getElementById('bl-toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'bl-toast-container';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(msg, type) {
    const kind = (type === 'success' || type === 'warning' || type === 'error') ? type : 'info';
    const icons = { success: '✓', warning: '⚠', error: '✕', info: 'ℹ' };
    const ttl = (kind === 'error' || kind === 'warning') ? 5600 : 4200;

    // Prefer dedicated #toast-box from 06-policies-modals.css if present in index.html
    const toastBox = document.getElementById('toast-box');
    if (toastBox) {
      toastBox.className = 'show toast-' + kind;
      toastBox.innerHTML =
        '<span class="toast-icon">' + icons[kind] + '</span>' +
        '<span class="toast-message">' + esc(msg) + '</span>' +
        '<button type="button" class="toast-close" aria-label="Dismiss">&times;</button>';
      const closeBtn = toastBox.querySelector('.toast-close');
      if (closeBtn) {
        closeBtn.onclick = function () { toastBox.classList.remove('show'); };
      }
      clearTimeout(toastBoxTimer);
      toastBoxTimer = setTimeout(function () {
        toastBox.classList.remove('show');
      }, ttl);
      return;
    }

    const container = getToastContainer();
    const toast = document.createElement('div');
    toast.className = 'bl-toast bl-toast--' + kind;
    toast.innerHTML =
      '<span style="font-weight:900;font-size:15px;">' + icons[kind] + '</span>' +
      '<div style="flex:1;">' + esc(msg) + '</div>' +
      '<button type="button" class="bl-toast__close" aria-label="Dismiss">&times;</button>';

    const remove = function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    };
    toast.querySelector('.bl-toast__close').addEventListener('click', remove);
    container.appendChild(toast);
    setTimeout(remove, ttl);
  }

  window.showToast = showToast;

  // ---------------------------------------------------------------------------
  // BLStoreSync — Offline-First localStorage + Strict firestore.rules Sync
  // Collections: users/{uid}, orders/{orderId}, inquiries/{inquiryId}
  // ---------------------------------------------------------------------------
  const KEYS = {
    PROFILE_PREFIX: 'blhq_profile_',
    ORDERS_ALL: 'blhq_orders_all',
    INQUIRIES_ALL: 'blhq_inquiries_all',
    RAZORPAY_KEY: 'blhq_razorpay_key_id',
    CUSTOM_STORE: 'blhq_custom_store'
  };

  function defaultProfile(uid, userLike) {
    const now = new Date().toISOString();
    return {
      uid: uid || '',
      name: (userLike && (userLike.displayName || userLike.name)) || '',
      email: (userLike && userLike.email) || '',
      phone: (userLike && userLike.phone) || '',
      phone10: normalizeIndianMobile(userLike && userLike.phone),
      tier: 'free',
      tierLabel: 'Free Reader',
      tierBilling: 'monthly',
      tierUpdatedAt: null,
      tierExpiresAt: null,
      emailVerified: Boolean(userLike && userLike.emailVerified),
      shippingAddress: {
        recipientName: (userLike && (userLike.displayName || userLike.name)) || '',
        phone: normalizeIndianMobile(userLike && userLike.phone),
        line1: '',
        city: '',
        state: '',
        pin: '',
        landmark: ''
      },
      unlockedProducts: [],
      createdAt: now,
      updatedAt: now,
      syncedToCloud: false
    };
  }

  function getCachedProfile(uid) {
    if (!uid) return null;
    return safeJsonParse(localStorage.getItem(KEYS.PROFILE_PREFIX + uid), null);
  }

  function writeCachedProfile(uid, profile) {
    if (!uid || !profile) return;
    try {
      localStorage.setItem(KEYS.PROFILE_PREFIX + uid, JSON.stringify(profile));
    } catch (e) {
      console.warn('[BLStoreSync] LocalStorage profile write error:', e);
    }
  }

  function normalizeShippingFromRemote(remoteAddr) {
    if (!remoteAddr || typeof remoteAddr !== 'object') return {};
    return {
      recipientName: remoteAddr.fullName || remoteAddr.name || remoteAddr.recipientName || '',
      phone: normalizeIndianMobile(remoteAddr.phone || ''),
      line1: remoteAddr.line1 || remoteAddr.address || '',
      city: remoteAddr.city || '',
      state: remoteAddr.state || '',
      pin: remoteAddr.pincode || remoteAddr.postalCode || remoteAddr.pin || '',
      landmark: remoteAddr.landmark || ''
    };
  }

  // Strictly builds whitelisted shippingAddress map matching firestore.rules
  function buildFirestoreShippingMap(addr) {
    if (!addr || typeof addr !== 'object') return null;
    const phoneDigits = normalizeIndianMobile(addr.phone || '');
    const phoneVal = phoneDigits.length === 10 ? ('+91' + phoneDigits) : '';
    const map = {};
    if (addr.recipientName || addr.fullName || addr.name) {
      map.fullName = String(addr.recipientName || addr.fullName || addr.name).trim().slice(0, 120);
    }
    if (phoneVal) map.phone = phoneVal;
    if (addr.line1) map.line1 = String(addr.line1).trim().slice(0, 250);
    if (addr.landmark) map.landmark = String(addr.landmark).trim().slice(0, 150);
    if (addr.city) map.city = String(addr.city).trim().slice(0, 80);
    if (addr.state) map.state = String(addr.state).trim().slice(0, 80);
    if (addr.pin || addr.pincode) map.pincode = String(addr.pin || addr.pincode).trim().slice(0, 20);
    map.country = 'India';
    return Object.keys(map).length > 1 ? map : null;
  }

  function mergeProfiles(base, incoming) {
    const a = base || {};
    const b = incoming || {};
    const unlockedSet = new Set([].concat(a.unlockedProducts || [], b.unlockedProducts || []).filter(Boolean));
    const mergedShipping = Object.assign(
      { recipientName: '', phone: '', line1: '', city: '', state: '', pin: '', landmark: '' },
      a.shippingAddress || {},
      normalizeShippingFromRemote(b.shippingAddress || {}),
      (b.shippingAddress && b.shippingAddress.pin !== undefined) ? b.shippingAddress : {}
    );
    const merged = Object.assign({}, a, b, {
      shippingAddress: mergedShipping,
      unlockedProducts: Array.from(unlockedSet),
      createdAt: toIso(b.createdAt || a.createdAt),
      updatedAt: toIso(b.updatedAt || a.updatedAt)
    });
    if (!merged.phone10 && merged.phone) {
      merged.phone10 = normalizeIndianMobile(merged.phone);
    }
    return merged;
  }

  async function loadUserProfile(uid, userLike) {
    if (!uid) return null;
    const local = getCachedProfile(uid);
    const seed = defaultProfile(uid, userLike);
    let profile = local ? mergeProfiles(seed, local) : seed;

    if (userLike) {
      if (userLike.email) profile.email = userLike.email;
      if (userLike.displayName && !profile.name) profile.name = userLike.displayName;
      if (typeof userLike.emailVerified === 'boolean') profile.emailVerified = userLike.emailVerified;
    }

    if (window.BL_DB && window.BL_AUTH && window.BL_AUTH.currentUser && window.BL_AUTH.currentUser.uid === uid) {
      try {
        const snap = await window.BL_DB.collection('users').doc(uid).get();
        if (snap.exists) {
          const remote = snap.data() || {};
          const normalizedRemote = Object.assign({}, remote, {
            shippingAddress: normalizeShippingFromRemote(remote.shippingAddress),
            createdAt: toIso(remote.createdAt),
            updatedAt: toIso(remote.updatedAt)
          });
          // Merge while keeping higher client-unlocked local tier/products if Admin SDK hasn't mirrored yet
          const merged = mergeProfiles(profile, normalizedRemote);
          if (profile.tier && profile.tier !== 'free' && normalizedRemote.tier === 'free') {
            merged.tier = profile.tier;
            merged.tierLabel = profile.tierLabel;
          }
          profile = merged;
          profile.syncedToCloud = true;
        }
      } catch (err) {
        console.info('[BLStoreSync] Firestore profile read fallback:', err && err.code);
      }
    }

    writeCachedProfile(uid, profile);
    return profile;
  }

  async function saveUserProfile(uid, patch) {
    if (!uid) return null;
    const current = getCachedProfile(uid) || defaultProfile(uid, window.BL_AUTH && window.BL_AUTH.currentUser);
    const merged = mergeProfiles(current, Object.assign({}, patch, {
      uid: uid,
      updatedAt: new Date().toISOString()
    }));
    if (merged.phone) {
      merged.phone10 = normalizeIndianMobile(merged.phone);
      if (merged.phone10.length === 10) merged.phone = '+91' + merged.phone10;
    }
    writeCachedProfile(uid, merged);

    // Sync strictly whitelisted fields matching firestore.rules users/{userId}
    if (window.BL_DB && window.BL_AUTH && window.BL_AUTH.currentUser && window.BL_AUTH.currentUser.uid === uid) {
      try {
        const docRef = window.BL_DB.collection('users').doc(uid);
        const safeName = (merged.name || (merged.email || 'Reader').split('@')[0]).trim().slice(0, 120) || 'Reader';
        const safeEmail = (merged.email || window.BL_AUTH.currentUser.email || '').trim();
        const safePhone = merged.phone10 && merged.phone10.length === 10 ? ('+91' + merged.phone10) : '';
        const shipMap = buildFirestoreShippingMap(merged.shippingAddress);

        if (isValidEmail(safeEmail)) {
          const existing = await docRef.get();
          if (!existing.exists) {
            const createPayload = {
              uid: uid,
              name: safeName,
              email: safeEmail,
              phone: safePhone || null,
              shippingAddress: shipMap,
              tier: 'free', // Strictly required by firestore.rules on client create
              unlockedProducts: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            };
            await docRef.set(createPayload);
          } else {
            // Strictly allowed update keys in firestore.rules: ['name', 'email', 'phone', 'shippingAddress', 'updatedAt']
            const updatePayload = {
              name: safeName,
              email: safeEmail,
              phone: safePhone || null,
              shippingAddress: shipMap,
              updatedAt: serverTimestamp()
            };
            await docRef.update(updatePayload);
          }
          merged.syncedToCloud = true;
          writeCachedProfile(uid, merged);
        }
      } catch (err) {
        merged.syncedToCloud = false;
        writeCachedProfile(uid, merged);
        console.info('[BLStoreSync] Profile saved locally; Firestore sync notice:', err && err.code);
      }
    }
    return merged;
  }

  async function unlockProducts(uid, productIds) {
    if (!uid || !productIds) return null;
    const list = Array.isArray(productIds) ? productIds : [productIds];
    const current = getCachedProfile(uid) || defaultProfile(uid, window.BL_AUTH && window.BL_AUTH.currentUser);
    const set = new Set([].concat(current.unlockedProducts || [], list).filter(Boolean));
    current.unlockedProducts = Array.from(set);
    current.updatedAt = new Date().toISOString();
    writeCachedProfile(uid, current);
    return current;
  }

  async function upgradeTier(uid, tierId, tierLabel, billingCycle) {
    if (!uid) return null;
    const now = new Date();
    const exp = new Date(now);
    exp.setDate(exp.getDate() + (billingCycle === 'annual' ? 365 : 30));
    const current = getCachedProfile(uid) || defaultProfile(uid, window.BL_AUTH && window.BL_AUTH.currentUser);
    current.tier = tierId;
    current.tierLabel = tierLabel || tierId;
    current.tierBilling = billingCycle || 'monthly';
    current.tierUpdatedAt = now.toISOString();
    current.tierExpiresAt = exp.toISOString();
    current.updatedAt = now.toISOString();
    writeCachedProfile(uid, current);
    return current;
  }

  // ---------------------------------------------------------------------------
  // Orders Persistence (localStorage + Strict firestore.rules orders/{orderId})
  // ---------------------------------------------------------------------------
  function getLocalOrders() {
    return safeJsonParse(localStorage.getItem(KEYS.ORDERS_ALL), []);
  }

  function saveLocalOrders(list) {
    try {
      localStorage.setItem(KEYS.ORDERS_ALL, JSON.stringify(list || []));
    } catch (e) {
      console.warn('[BLStoreSync] Could not save local orders:', e);
    }
  }

  function mapToFirestoreOrderStatus(localStatus) {
    if (localStatus === 'paid' || localStatus === 'razorpay_client_captured') return 'razorpay_client_captured';
    if (localStatus === 'sandbox_preview') return 'sandbox_preview';
    if (localStatus === 'free' || localStatus === 'free_download') return 'free_download';
    return 'pending_payment';
  }

  function normalizeRemoteOrder(docId, d) {
    const statusMap = {
      razorpay_client_captured: 'paid',
      sandbox_preview: 'sandbox_preview',
      free_download: 'free',
      pending_payment: 'pending_request'
    };
    const localPayStatus = statusMap[d.status] || d.paymentStatus || 'paid';
    return {
      orderId: docId || d.orderId,
      uid: d.uid || 'guest',
      customerName: d.buyerName || d.customerName || '',
      customerEmail: d.buyerEmail || d.customerEmail || '',
      customerPhone: (d.shippingAddress && d.shippingAddress.phone) || d.customerPhone || '',
      orderType: d.orderType || (d.category === 'Membership' ? 'membership' : (d.category === 'Donation' ? 'donation' : 'store')),
      itemId: d.productId || d.itemId || '',
      itemTitle: d.productTitle || d.itemTitle || 'BharatLens HQ Order',
      category: d.category || 'Soft Digital Products',
      totalInr: typeof d.amountInr === 'number' ? d.amountInr : (Number(d.totalInr) || 0),
      currency: d.currency || 'INR',
      paymentId: d.razorpayPaymentId || d.paymentRef || d.paymentId || '',
      paymentStatus: localPayStatus,
      deliveryStatus: d.deliveryStatus || (d.shippingAddress ? 'Order Confirmed — Preparing Dispatch' : 'Instant Digital Delivery'),
      shippingAddress: d.shippingAddress ? normalizeShippingFromRemote(d.shippingAddress) : null,
      createdAt: toIso(d.createdAt),
      syncedToCloud: true
    };
  }

  async function recordOrder(orderData) {
    const now = new Date().toISOString();
    const authUid = window.BL_AUTH && window.BL_AUTH.currentUser ? window.BL_AUTH.currentUser.uid : null;
    const order = Object.assign({
      orderId: generateId('BLHQ'),
      uid: authUid || 'guest',
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      orderType: 'store', // 'store' | 'membership' | 'donation'
      itemId: '',
      itemTitle: '',
      category: 'Soft Digital Products',
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 0,
      currency: 'INR',
      paymentMethod: 'razorpay',
      paymentId: '',
      paymentStatus: 'paid', // 'paid' | 'sandbox_preview' | 'pending_request' | 'free'
      deliveryStatus: 'Instant Digital Delivery',
      shippingAddress: null,
      serviceBrief: null,
      donorNote: '',
      quantity: 1,
      createdAt: now,
      updatedAt: now,
      syncedToCloud: false
    }, orderData || {});

    const all = getLocalOrders().filter(function (o) { return o.orderId !== order.orderId; });
    all.unshift(order);
    saveLocalOrders(all);

    // Local entitlement unlock for instant UX
    if (order.uid && order.uid !== 'guest') {
      if (order.orderType === 'store' && order.itemId && (order.paymentStatus === 'paid' || order.paymentStatus === 'sandbox_preview' || order.paymentStatus === 'free')) {
        await unlockProducts(order.uid, order.itemId);
      }
      if (order.orderType === 'membership' && order.tierId && (order.paymentStatus === 'paid' || order.paymentStatus === 'sandbox_preview')) {
        await upgradeTier(order.uid, order.tierId, order.itemTitle, order.billingCycle);
      }
    }

    // Write strictly validated order payload matching firestore.rules orders/{orderId}
    if (window.BL_DB && authUid && order.uid === authUid) {
      try {
        const fsStatus = mapToFirestoreOrderStatus(order.paymentStatus);
        const fsAmount = fsStatus === 'free_download' ? 0 : Math.max(0, Number(order.totalInr) || 0);
        const fsPayload = {
          uid: authUid,
          productId: String(order.itemId || order.orderId).slice(0, 100),
          productTitle: String(order.itemTitle || 'BharatLens HQ Order').slice(0, 200),
          category: String(order.category || order.orderType || 'Store').slice(0, 60),
          amountInr: fsAmount,
          currency: 'INR',
          status: fsStatus,
          createdAt: serverTimestamp(),
          quantity: Math.max(1, Math.min(100, parseInt(order.quantity, 10) || 1))
        };
        const shipMap = buildFirestoreShippingMap(order.shippingAddress);
        if (shipMap) fsPayload.shippingAddress = shipMap;
        if (order.paymentId) {
          if (String(order.paymentId).startsWith('pay_')) {
            fsPayload.razorpayPaymentId = String(order.paymentId).slice(0, 100);
          } else {
            fsPayload.paymentRef = String(order.paymentId).slice(0, 100);
          }
        }
        if (order.customerName) fsPayload.buyerName = String(order.customerName).slice(0, 120);
        if (isValidEmail(order.customerEmail)) fsPayload.buyerEmail = order.customerEmail.trim();

        await window.BL_DB.collection('orders').doc(order.orderId).set(fsPayload);
        order.syncedToCloud = true;
        const refreshed = getLocalOrders().map(function (o) { return o.orderId === order.orderId ? order : o; });
        saveLocalOrders(refreshed);
      } catch (err) {
        console.info('[BLStoreSync] Order saved locally; Firestore sync notice:', err && err.code);
      }
    }

    return order;
  }

  async function updateOrderStatus(orderId, patch) {
    const all = getLocalOrders();
    let updated = null;
    const next = all.map(function (o) {
      if (o.orderId === orderId) {
        updated = Object.assign({}, o, patch, { updatedAt: new Date().toISOString() });
        return updated;
      }
      return o;
    });
    saveLocalOrders(next);
    return updated;
  }

  async function loadUserOrders(uid, email) {
    const local = getLocalOrders().filter(function (o) {
      return (uid && o.uid === uid) || (email && o.customerEmail && o.customerEmail.toLowerCase() === email.toLowerCase());
    });

    const map = {};
    local.forEach(function (o) { map[o.orderId] = o; });

    if (window.BL_DB && uid && window.BL_AUTH && window.BL_AUTH.currentUser && window.BL_AUTH.currentUser.uid === uid) {
      try {
        const snap = await window.BL_DB.collection('orders').where('uid', '==', uid).get();
        snap.forEach(function (doc) {
          const norm = normalizeRemoteOrder(doc.id, doc.data() || {});
          map[norm.orderId] = Object.assign({}, norm, map[norm.orderId] || {}, { syncedToCloud: true });
        });
      } catch (err) {
        console.info('[BLStoreSync] Firestore user orders fallback:', err && err.code);
      }
    }

    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0);
    });
  }

  async function loadAllOrdersForAdmin() {
    const map = {};
    getLocalOrders().forEach(function (o) { map[o.orderId] = o; });
    let cloudConnected = false;

    if (window.BL_DB && window.BL_AUTH && window.BL_AUTH.currentUser) {
      try {
        const snap = await window.BL_DB.collection('orders')
          .where('uid', '==', window.BL_AUTH.currentUser.uid)
          .get();
        cloudConnected = true;
        snap.forEach(function (doc) {
          const norm = normalizeRemoteOrder(doc.id, doc.data() || {});
          map[norm.orderId] = Object.assign({}, norm, map[norm.orderId] || {}, { syncedToCloud: true });
        });
      } catch (err) {
        console.info('[BLStoreSync] Admin Firestore orders fallback:', err && err.code);
      }
    }

    const list = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0);
    });
    return { orders: list, cloudConnected: cloudConnected };
  }

  // ---------------------------------------------------------------------------
  // Inquiries Persistence (localStorage + Strict firestore.rules inquiries/{id})
  // ---------------------------------------------------------------------------
  function getLocalInquiries() {
    return safeJsonParse(localStorage.getItem(KEYS.INQUIRIES_ALL), []);
  }

  function saveLocalInquiries(list) {
    try {
      localStorage.setItem(KEYS.INQUIRIES_ALL, JSON.stringify(list || []));
    } catch (e) {
      console.warn('[BLStoreSync] Could not save local inquiries:', e);
    }
  }

  async function recordInquiry(inquiryData) {
    const now = new Date().toISOString();
    const authUid = window.BL_AUTH && window.BL_AUTH.currentUser ? window.BL_AUTH.currentUser.uid : null;
    const record = Object.assign({
      id: generateId('BLHQ-FUND'),
      uid: authUid,
      name: '',
      organization: '',
      email: '',
      phone: '',
      partnershipType: 'Brand Sponsorship',
      budgetRange: '',
      proposalBrief: '',
      status: 'received',
      createdAt: now,
      syncedToCloud: false
    }, inquiryData || {});

    const all = getLocalInquiries().filter(function (x) { return x.id !== record.id; });
    all.unshift(record);
    saveLocalInquiries(all);

    // Strictly whitelisted payload matching firestore.rules inquiries/{inquiryId}
    // Allowed keys: ['name', 'email', 'type', 'message', 'createdAt', 'organization', 'phone', 'budget', 'uid']
    if (window.BL_DB && isValidEmail(record.email)) {
      try {
        const phone10 = normalizeIndianMobile(record.phone);
        const fsPayload = {
          name: String(record.name || 'Visitor').trim().slice(0, 120),
          email: record.email.trim(),
          type: String(record.partnershipType || record.type || 'General Inquiry').trim().slice(0, 80),
          message: String(record.proposalBrief || record.message || 'Inquiry submitted').trim().slice(0, 3000),
          createdAt: serverTimestamp(),
          organization: record.organization ? String(record.organization).trim().slice(0, 150) : null,
          phone: phone10.length === 10 ? ('+91' + phone10) : null,
          budget: record.budgetRange ? String(record.budgetRange).trim().slice(0, 80) : null,
          uid: authUid || null
        };
        await window.BL_DB.collection('inquiries').doc(record.id).set(fsPayload);
        record.syncedToCloud = true;
        const refreshed = getLocalInquiries().map(function (x) { return x.id === record.id ? record : x; });
        saveLocalInquiries(refreshed);
      } catch (err) {
        console.info('[BLStoreSync] Inquiry saved locally; Firestore sync notice:', err && err.code);
      }
    }
    return record;
  }

  async function loadAllInquiriesForAdmin() {
    // Note: firestore.rules intentionally denies client reads on inquiries to protect investor PII;
    // admin browser reads locally captured inquiries cleanly (server console holds all cloud inquiries).
    const list = getLocalInquiries().sort(function (a, b) {
      return (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0);
    });
    return { inquiries: list, cloudConnected: false };
  }

  async function syncPendingToFirestore(uid) {
    if (!window.BL_DB || !uid || !window.BL_AUTH || !window.BL_AUTH.currentUser || window.BL_AUTH.currentUser.uid !== uid) {
      return;
    }
    const cached = getCachedProfile(uid);
    if (cached && !cached.syncedToCloud) {
      await saveUserProfile(uid, {});
    }
  }

  function getCustomRazorpayKey() {
    return (localStorage.getItem(KEYS.RAZORPAY_KEY) || '').trim();
  }

  function setCustomRazorpayKey(key) {
    const clean = String(key || '').trim();
    if (!clean) {
      localStorage.removeItem(KEYS.RAZORPAY_KEY);
    } else {
      localStorage.setItem(KEYS.RAZORPAY_KEY, clean);
    }
  }

  window.BLStoreSync = {
    KEYS: KEYS,
    defaultProfile: defaultProfile,
    getCachedProfile: getCachedProfile,
    loadUserProfile: loadUserProfile,
    saveUserProfile: saveUserProfile,
    unlockProducts: unlockProducts,
    upgradeTier: upgradeTier,
    recordOrder: recordOrder,
    updateOrderStatus: updateOrderStatus,
    loadUserOrders: loadUserOrders,
    loadAllOrdersForAdmin: loadAllOrdersForAdmin,
    recordInquiry: recordInquiry,
    loadAllInquiriesForAdmin: loadAllInquiriesForAdmin,
    syncPendingToFirestore: syncPendingToFirestore,
    getCustomRazorpayKey: getCustomRazorpayKey,
    setCustomRazorpayKey: setCustomRazorpayKey
  };
})(window, document);
