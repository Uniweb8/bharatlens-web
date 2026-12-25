/**
 * BharatLens HQ (https://bharatlenshq.com)
 * Module 2: auth-engine.js
 * Authentication Modal (Separate Sign In / Sign Up tabs + Google 1-Click + Email Verification + Password Reset),
 * Seamless Checkout Auth Gate (requireAuthForCheckout),
 * Navbar Auth UI Sync (#nav-auth-slot),
 * and 4-Tab Light-Theme Account Dashboard (#account-view).
 */
(function (window, document) {
  'use strict';

  const U = window.BLUtils;
  const Sync = window.BLStoreSync;

  const TIER_META = {
    free: {
      id: 'free',
      name: 'Free Reader',
      pillClass: 'bl-pill--slate',
      discountPct: 0,
      freeShipping: false,
      benefits: [
        'Unlimited access to all BharatLens HQ editorial reports & polls',
        'Access to Free Sample Study Notes PDFs',
        'Order history & instant digital receipt storage'
      ]
    },
    insider: {
      id: 'insider',
      name: 'HQ Insider',
      pillClass: 'bl-pill--navy',
      discountPct: 0,
      freeShipping: false,
      benefits: [
        'All Article Study Notes PDFs unlocked automatically (BrahMos-2, AMCA, Gaganyaan, Trade, UNSC + new notes)',
        'Ad-light distraction-free reading experience across bharatlenshq.com',
        'Early access to upcoming multi-part investigative series',
        'Official HQ Insider Member badge'
      ]
    },
    pro: {
      id: 'pro',
      name: 'HQ Pro Research',
      pillClass: 'bl-pill--gold',
      discountPct: 15,
      freeShipping: false,
      benefits: [
        'Everything in HQ Insider + ALL Digital E-Books & Bharat 2027 Strategic Almanac',
        'Full access to Software Starter Templates & Creator Automation Blueprints',
        '15% Member Discount on all Hard Copy printed dossiers & A3 wall charts',
        'Priority topic research requests with BharatLens HQ Editorial Desk'
      ]
    },
    patron: {
      id: 'patron',
      name: 'Institutional / Patron',
      pillClass: 'bl-pill--emerald',
      discountPct: 15,
      freeShipping: true,
      benefits: [
        'Everything in HQ Pro Research + multi-seat institutional reading credit',
        '15% Discount + Quarterly Printed Spiral-Bound Master Dossier couriered FREE pan-India',
        'Official website & dossier Patron / Sponsor recognition credit',
        'Quarterly 1-on-1 consulting or bespoke research dossier request included'
      ]
    }
  };

  const state = {
    user: null,
    profile: null,
    initialized: false,
    modalMode: 'signin', // 'signin' | 'signup' | 'forgot' | 'verify-sent'
    modalBanner: '',
    pendingPostLoginCallback: null,
    activeAccountTab: 'library', // 'library' | 'orders' | 'membership' | 'profile'
    resendCooldownUntil: 0,
    authActionInFlight: false
  };

  let readyResolve;
  const readyPromise = new Promise(function (resolve) {
    readyResolve = resolve;
  });

  // ---------------------------------------------------------------------------
  // Friendly Firebase Auth Error Mapping
  // ---------------------------------------------------------------------------
  function mapAuthError(err) {
    const code = (err && err.code) || '';
    switch (code) {
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please switch to the Sign In tab.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password is too weak. Please use at least 8 characters with letters and numbers.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Incorrect email or password. Please double-check or click "Forgot Password?".';
      case 'auth/too-many-requests':
        return 'Too many attempts detected. Please wait a minute and try again.';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in popup was closed before completing.';
      case 'auth/popup-blocked':
        return 'Your browser blocked the Google sign-in popup. Please allow popups for bharatlenshq.com or use Email & Password.';
      case 'auth/unauthorized-domain':
        return 'Google sign-in is not yet authorized on this preview domain. Please sign in with Email & Password or open https://bharatlenshq.com.';
      case 'auth/network-request-failed':
        return 'Network error while connecting to BharatLens Auth. Please check your internet connection.';
      default:
        return (err && err.message) ? err.message.replace(/^Firebase:\s*/i, '') : 'Authentication failed. Please try again.';
    }
  }

  // ---------------------------------------------------------------------------
  // Auth Initialization & Listener
  // ---------------------------------------------------------------------------
  function init() {
    if (state.initialized) return readyPromise;
    state.initialized = true;

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAuthModal();
    });

    if (!window.BL_AUTH) {
      updateNavAuthUI();
      readyResolve(null);
      return readyPromise;
    }

    window.BL_AUTH.onAuthStateChanged(async function (user) {
      state.user = user || null;
      if (user) {
        state.profile = await Sync.loadUserProfile(user.uid, user);
        Sync.syncPendingToFirestore(user.uid).catch(function () {});
      } else {
        state.profile = null;
      }

      updateNavAuthUI();
      readyResolve(user);

      window.dispatchEvent(new CustomEvent('bl:authchange', {
        detail: { user: state.user, profile: state.profile }
      }));

      // Refresh Account Dashboard if currently open
      const accView = document.getElementById('account-view');
      if (accView && accView.style.display !== 'none') {
        renderAccountView(state.activeAccountTab);
      }

      // If user authenticated outside explicit handler (e.g. session restore) with a queued callback
      if (user && !state.authActionInFlight && typeof state.pendingPostLoginCallback === 'function') {
        const cb = state.pendingPostLoginCallback;
        state.pendingPostLoginCallback = null;
        closeAuthModal();
        try {
          cb(state.user, state.profile);
        } catch (cbErr) {
          console.error('[BLAuth] Post-login callback error:', cbErr);
        }
      }
    });

    return readyPromise;
  }

  // ---------------------------------------------------------------------------
  // Navbar Auth Slot Sync (#nav-auth-slot)
  // ---------------------------------------------------------------------------
  function updateNavAuthUI() {
    const slot = document.getElementById('nav-auth-slot');
    if (!slot) return;

    if (!state.user) {
      slot.innerHTML =
        '<div class="bl-nav-auth">' +
          '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" id="nav-signin-btn" onclick="BLAuth.openAuthModal(\'signin\')">Sign In</button>' +
          '<button type="button" class="bl-btn bl-btn--navy bl-btn--sm" id="nav-signup-btn" onclick="BLAuth.openAuthModal(\'signup\')">Sign Up</button>' +
        '</div>';
      return;
    }

    const name = (state.profile && state.profile.name) || state.user.displayName || (state.user.email || 'Reader').split('@')[0];
    const firstName = name.split(' ')[0];
    const initials = U.getInitials(name, state.user.email);
    const tier = getTier();
    const tierBadge = tier !== 'free'
      ? '<span class="bl-pill bl-pill--gold" style="padding:2px 7px;font-size:10px;">' + U.esc(TIER_META[tier].name.replace('HQ ', '')) + '</span>'
      : '';

    slot.innerHTML =
      '<div class="bl-nav-auth">' +
        '<button type="button" class="bl-user-chip" id="nav-account-chip" onclick="BLAuth.openAccountDashboard()" title="Open Account Dashboard">' +
          '<span class="bl-avatar">' + U.esc(initials) + '</span>' +
          '<span>' + U.esc(firstName) + '</span>' +
          tierBadge +
        '</button>' +
        '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" id="nav-signout-btn" onclick="BLAuth.signOut()">Sign Out</button>' +
      '</div>';
  }

  function openAccountDashboard(tab) {
    if (tab) state.activeAccountTab = tab;
    if (window.BLApp && typeof window.BLApp.navigate === 'function') {
      window.BLApp.navigate(tab ? ('account/' + tab) : 'account');
    } else {
      location.hash = tab ? ('account/' + tab) : 'account';
    }
  }

  // ---------------------------------------------------------------------------
  // Seamless Checkout Auth Gate
  // ---------------------------------------------------------------------------
  function requireAuthForCheckout(actionFn) {
    if (state.user) {
      if (typeof actionFn === 'function') {
        actionFn(state.user, state.profile);
      }
      return true;
    }
    openAuthModal(
      'signup',
      actionFn,
      'Create a free BharatLens HQ account (or Sign In) to save your purchase, unlock instant PDF downloads & track orders.'
    );
    return false;
  }

  // ---------------------------------------------------------------------------
  // Auth Modal Rendering (Separate Sign In & Sign Up Tabs + Google 1-Click)
  // ---------------------------------------------------------------------------
  function getModalRoot() {
    let root = document.getElementById('auth-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'auth-modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function openAuthModal(mode, postLoginCallback, bannerMsg) {
    state.modalMode = (mode === 'signup' || mode === 'forgot' || mode === 'verify-sent') ? mode : 'signin';
    state.pendingPostLoginCallback = typeof postLoginCallback === 'function' ? postLoginCallback : null;
    state.modalBanner = bannerMsg || '';
    renderAuthModal();
  }

  function closeAuthModal() {
    const root = document.getElementById('auth-modal-root');
    if (root) root.innerHTML = '';
    if (!state.user) {
      state.pendingPostLoginCallback = null;
    }
    state.modalBanner = '';
  }

  function switchAuthTab(mode) {
    state.modalMode = mode;
    renderAuthModal();
  }

  function setModalError(msg) {
    const box = document.getElementById('auth-error-box');
    if (!box) return;
    if (!msg) {
      box.style.display = 'none';
      box.textContent = '';
    } else {
      box.style.display = 'block';
      box.textContent = msg;
    }
  }

  function setModalBusy(busy, label) {
    const btn = document.getElementById('auth-submit-btn');
    const gBtn = document.getElementById('auth-google-btn');
    if (btn) {
      if (busy) {
        btn.dataset.origText = btn.dataset.origText || btn.textContent;
        btn.textContent = label || 'Please wait...';
        btn.disabled = true;
      } else {
        btn.textContent = btn.dataset.origText || btn.textContent;
        btn.disabled = false;
      }
    }
    if (gBtn) gBtn.disabled = Boolean(busy);
  }

  function togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    if (btnEl) btnEl.textContent = isPass ? 'Hide' : 'Show';
  }

  function googleSvg() {
    return '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">' +
      '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
      '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
      '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
      '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>' +
      '</svg>';
  }

  function renderAuthModal() {
    const root = getModalRoot();
    const mode = state.modalMode;

    const bannerHtml = state.modalBanner
      ? '<div class="bl-alert bl-alert--info" style="font-weight:600;">🔒 ' + U.esc(state.modalBanner) + '</div>'
      : '';

    let bodyHtml = '';

    if (mode === 'verify-sent') {
      const email = (state.user && state.user.email) || (state.profile && state.profile.email) || '';
      bodyHtml =
        '<div style="text-align:center;padding:8px 0 6px;">' +
          '<div style="width:58px;height:58px;margin:0 auto 14px;border-radius:50%;background:#F0FDF4;border:2px solid #86EFAC;color:#15803D;font-size:28px;display:grid;place-items:center;">✓</div>' +
          '<h3 style="font-size:20px;color:#0B2545;margin-bottom:8px;">Welcome to BharatLens HQ!</h3>' +
          '<p style="font-size:14px;color:#475569;margin-bottom:16px;">Your account is created and you are <strong>signed in</strong>. We have sent a verification link to <strong>' + U.esc(email) + '</strong>. Please verify your email (check Promotions/Spam if needed).</p>' +
          '<div style="display:flex;flex-direction:column;gap:10px;max-width:340px;margin:0 auto;">' +
            '<button type="button" class="bl-btn bl-btn--navy bl-btn--full" onclick="BLAuth.closeAuthModal(); BLAuth.openAccountDashboard(\'library\');">Go to My Account Dashboard →</button>' +
            '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" onclick="BLAuth.resendVerificationEmail()">Resend Verification Email</button>' +
          '</div>' +
        '</div>';
    } else if (mode === 'forgot') {
      bodyHtml =
        '<form id="auth-forgot-form" onsubmit="BLAuth.handleForgotSubmit(event)">' +
          '<div class="bl-alert bl-alert--info">Enter your registered BharatLens HQ email address and we will send a secure password reset link immediately.</div>' +
          '<div id="auth-error-box" class="bl-alert bl-alert--error" style="display:none;"></div>' +
          '<div class="bl-field">' +
            '<label class="bl-label" for="forgot-email">Registered Email Address</label>' +
            '<input class="bl-input" id="forgot-email" type="email" required autocomplete="email" placeholder="you@example.com" />' +
          '</div>' +
          '<button type="submit" id="auth-submit-btn" class="bl-btn bl-btn--navy bl-btn--full">Send Password Reset Link</button>' +
          '<div style="text-align:center;margin-top:14px;">' +
            '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" onclick="BLAuth.switchAuthTab(\'signin\')">← Back to Sign In</button>' +
          '</div>' +
        '</form>';
    } else {
      const tabsHtml =
        '<div class="bl-tabs" style="margin-bottom:16px;">' +
          '<button type="button" id="auth-tab-signin" class="bl-tab-btn ' + (mode === 'signin' ? 'active' : '') + '" style="flex:1;" onclick="BLAuth.switchAuthTab(\'signin\')">Sign In</button>' +
          '<button type="button" id="auth-tab-signup" class="bl-tab-btn ' + (mode === 'signup' ? 'active' : '') + '" style="flex:1;" onclick="BLAuth.switchAuthTab(\'signup\')">Create Account</button>' +
        '</div>';

      const googleBtnHtml =
        '<button type="button" id="auth-google-btn" class="bl-btn bl-btn--outline bl-btn--full" style="padding:11px 16px;" onclick="BLAuth.handleGoogleSignIn()">' +
          googleSvg() +
          '<span>Continue with Google (1-Click)</span>' +
        '</button>' +
        '<div class="bl-divider">or continue with email</div>';

      if (mode === 'signin') {
        bodyHtml =
          bannerHtml +
          tabsHtml +
          googleBtnHtml +
          '<div id="auth-error-box" class="bl-alert bl-alert--error" style="display:none;"></div>' +
          '<form id="auth-signin-form" onsubmit="BLAuth.handleSignIn(event)">' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="signin-email">Email Address</label>' +
              '<input class="bl-input" id="signin-email" type="email" required autocomplete="email" placeholder="you@example.com" />' +
            '</div>' +
            '<div class="bl-field">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                '<label class="bl-label" for="signin-password">Password</label>' +
                '<button type="button" id="auth-forgot-btn" onclick="BLAuth.switchAuthTab(\'forgot\')" style="background:none;border:none;color:#D97706;font-size:12px;font-weight:700;cursor:pointer;">Forgot Password?</button>' +
              '</div>' +
              '<div class="bl-pass-wrap">' +
                '<input class="bl-input" id="signin-password" type="password" required autocomplete="current-password" placeholder="Enter your password" />' +
                '<button type="button" class="bl-pass-toggle" onclick="BLAuth.togglePasswordVisibility(\'signin-password\', this)">Show</button>' +
              '</div>' +
            '</div>' +
            '<button type="submit" id="auth-submit-btn" class="bl-btn bl-btn--navy bl-btn--full" style="margin-top:4px;">Sign In to BharatLens HQ</button>' +
            '<p style="text-align:center;font-size:12.5px;color:#64748B;margin-top:14px;">New to BharatLens HQ? <button type="button" onclick="BLAuth.switchAuthTab(\'signup\')" style="background:none;border:none;color:#0B2545;font-weight:800;cursor:pointer;text-decoration:underline;">Create a free account</button></p>' +
          '</form>';
      } else {
        bodyHtml =
          bannerHtml +
          tabsHtml +
          googleBtnHtml +
          '<div id="auth-error-box" class="bl-alert bl-alert--error" style="display:none;"></div>' +
          '<form id="auth-signup-form" onsubmit="BLAuth.handleSignUp(event)">' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="signup-name">Full Name</label>' +
              '<input class="bl-input" id="signup-name" type="text" required minlength="2" autocomplete="name" placeholder="e.g. Aarav Sharma" />' +
            '</div>' +
            '<div class="bl-grid-2">' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="signup-email">Email Address</label>' +
                '<input class="bl-input" id="signup-email" type="email" required autocomplete="email" placeholder="you@example.com" />' +
              '</div>' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="signup-phone">Indian Mobile Number</label>' +
                '<div class="bl-input-group">' +
                  '<span class="bl-input-prefix">+91</span>' +
                  '<input class="bl-input" id="signup-phone" type="tel" required inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" placeholder="9876543210" />' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<p style="font-size:11.5px;color:#64748B;margin:-6px 0 12px;">Your +91 number is pre-filled for Razorpay UPI/OTP payment verification & Hard Copy courier tracking.</p>' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="signup-password">Create Password (min. 8 characters)</label>' +
              '<div class="bl-pass-wrap">' +
                '<input class="bl-input" id="signup-password" type="password" required minlength="8" autocomplete="new-password" placeholder="Minimum 8 characters" />' +
                '<button type="button" class="bl-pass-toggle" onclick="BLAuth.togglePasswordVisibility(\'signup-password\', this)">Show</button>' +
              '</div>' +
            '</div>' +
            '<button type="submit" id="auth-submit-btn" class="bl-btn bl-btn--gold bl-btn--full" style="margin-top:4px;">Create Free Account & Continue →</button>' +
            '<p style="text-align:center;font-size:11.5px;color:#64748B;margin-top:12px;">We automatically send an email verification link. By continuing you agree to BharatLens HQ Terms & Privacy Policy.</p>' +
          '</form>';
      }
    }

    const titleMap = {
      signin: 'Sign In to BharatLens HQ',
      signup: 'Create Your BharatLens HQ Account',
      forgot: 'Reset Your Password',
      'verify-sent': 'Verify Your Email Address'
    };

    root.innerHTML =
      '<div class="bl-modal-backdrop" onclick="if(event.target===this) BLAuth.closeAuthModal()">' +
        '<div class="bl-modal" role="dialog" aria-modal="true" aria-labelledby="bl-auth-modal-title">' +
          '<div class="bl-modal__head">' +
            '<div>' +
              '<div id="bl-auth-modal-title" class="bl-modal__title">' + U.esc(titleMap[mode] || 'BharatLens HQ Account') + '</div>' +
              '<div class="bl-modal__sub">Secure Firebase Auth • Digital Library • Order & Courier Tracking</div>' +
            '</div>' +
            '<button type="button" class="bl-modal__close" aria-label="Close modal" onclick="BLAuth.closeAuthModal()">&times;</button>' +
          '</div>' +
          '<div class="bl-modal__body">' + bodyHtml + '</div>' +
        '</div>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // Auth Actions: Sign Up, Sign In, Google 1-Click, Forgot Password, Verify
  // ---------------------------------------------------------------------------
  async function handleSignUp(event) {
    event.preventDefault();
    setModalError('');

    const name = (document.getElementById('signup-name').value || '').trim();
    const email = (document.getElementById('signup-email').value || '').trim();
    const phoneRaw = (document.getElementById('signup-phone').value || '').trim();
    const password = document.getElementById('signup-password').value || '';

    if (name.length < 2) return setModalError('Please enter your full name (at least 2 characters).');
    if (!U.isValidEmail(email)) return setModalError('Please enter a valid email address.');
    if (!U.isValidIndianMobile(phoneRaw)) return setModalError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
    if (password.length < 8) return setModalError('Password must be at least 8 characters long.');

    if (!window.BL_AUTH) {
      return setModalError('Authentication service is currently unavailable. Please reload the page.');
    }

    const phone10 = U.normalizeIndianMobile(phoneRaw);
    const hasPostLoginCb = typeof state.pendingPostLoginCallback === 'function';

    setModalBusy(true, 'Creating your account...');
    state.authActionInFlight = true;
    try {
      const cred = await window.BL_AUTH.createUserWithEmailAndPassword(email, password);
      const user = cred.user;

      try {
        await user.updateProfile({ displayName: name });
      } catch (pErr) {
        console.warn('[BLAuth] displayName update notice:', pErr);
      }

      // Send Firebase Email Verification automatically
      try {
        await user.sendEmailVerification();
      } catch (vErr) {
        console.warn('[BLAuth] Verification email notice:', vErr);
      }

      const profile = await Sync.saveUserProfile(user.uid, {
        uid: user.uid,
        name: name,
        email: email,
        phone: '+91' + phone10,
        phone10: phone10,
        tier: 'free',
        tierLabel: 'Free Reader',
        emailVerified: Boolean(user.emailVerified),
        shippingAddress: {
          recipientName: name,
          phone: phone10,
          line1: '',
          city: '',
          state: '',
          pin: '',
          landmark: ''
        },
        createdAt: new Date().toISOString()
      });

      state.user = user;
      state.profile = profile;
      updateNavAuthUI();
      window.dispatchEvent(new CustomEvent('bl:authchange', { detail: { user: state.user, profile: state.profile } }));

      if (hasPostLoginCb) {
        window.showToast('Account created & verification email sent! Continuing to checkout...', 'success');
        if (typeof state.pendingPostLoginCallback === 'function') {
          const cb = state.pendingPostLoginCallback;
          state.pendingPostLoginCallback = null;
          closeAuthModal();
          cb(state.user, state.profile);
        }
      } else {
        window.showToast('Account created! Verification email sent to ' + email, 'success');
        state.modalMode = 'verify-sent';
        renderAuthModal();
      }
    } catch (err) {
      setModalBusy(false);
      setModalError(mapAuthError(err));
    } finally {
      state.authActionInFlight = false;
    }
  }

  async function handleSignIn(event) {
    event.preventDefault();
    setModalError('');

    const email = (document.getElementById('signin-email').value || '').trim();
    const password = document.getElementById('signin-password').value || '';

    if (!U.isValidEmail(email)) return setModalError('Please enter a valid email address.');
    if (!password) return setModalError('Please enter your password.');
    if (!window.BL_AUTH) return setModalError('Authentication service is currently unavailable.');

    setModalBusy(true, 'Signing you in...');
    state.authActionInFlight = true;
    try {
      const cred = await window.BL_AUTH.signInWithEmailAndPassword(email, password);
      const user = cred.user;
      state.user = user;
      state.profile = await Sync.loadUserProfile(user.uid, user);
      updateNavAuthUI();
      window.dispatchEvent(new CustomEvent('bl:authchange', { detail: { user: state.user, profile: state.profile } }));

      window.showToast('Welcome back, ' + ((state.profile && state.profile.name) || user.displayName || 'Reader') + '!', 'success');

      if (typeof state.pendingPostLoginCallback === 'function') {
        const cb = state.pendingPostLoginCallback;
        state.pendingPostLoginCallback = null;
        closeAuthModal();
        cb(state.user, state.profile);
      } else {
        closeAuthModal();
      }
    } catch (err) {
      setModalBusy(false);
      setModalError(mapAuthError(err));
    } finally {
      state.authActionInFlight = false;
    }
  }

  async function handleGoogleSignIn() {
    setModalError('');
    if (!window.BL_AUTH || !window.firebase || !window.firebase.auth) {
      return setModalError('Google Sign-In is unavailable offline. Please check your connection.');
    }

    setModalBusy(true, 'Connecting to Google...');
    state.authActionInFlight = true;
    try {
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await window.BL_AUTH.signInWithPopup(provider);
      const user = cred.user;

      const existing = await Sync.loadUserProfile(user.uid, user);
      const saved = await Sync.saveUserProfile(user.uid, {
        uid: user.uid,
        name: existing.name || user.displayName || (user.email || 'Reader').split('@')[0],
        email: user.email || existing.email,
        emailVerified: Boolean(user.emailVerified),
        tier: existing.tier || 'free',
        tierLabel: existing.tierLabel || 'Free Reader'
      });

      state.user = user;
      state.profile = saved;
      updateNavAuthUI();
      window.dispatchEvent(new CustomEvent('bl:authchange', { detail: { user: state.user, profile: state.profile } }));

      window.showToast('Signed in with Google as ' + (saved.name || user.email), 'success');

      if (typeof state.pendingPostLoginCallback === 'function') {
        const cb = state.pendingPostLoginCallback;
        state.pendingPostLoginCallback = null;
        closeAuthModal();
        cb(state.user, state.profile);
      } else {
        closeAuthModal();
      }
    } catch (err) {
      setModalBusy(false);
      setModalError(mapAuthError(err));
    } finally {
      state.authActionInFlight = false;
    }
  }

  async function handleForgotSubmit(event) {
    event.preventDefault();
    setModalError('');
    const email = (document.getElementById('forgot-email').value || '').trim();
    if (!U.isValidEmail(email)) return setModalError('Please enter a valid email address.');
    if (!window.BL_AUTH) return setModalError('Authentication service unavailable.');

    setModalBusy(true, 'Sending reset link...');
    try {
      await window.BL_AUTH.sendPasswordResetEmail(email);
      window.showToast('Password reset link sent to ' + email + '. Please check Inbox & Spam.', 'success');
      switchAuthTab('signin');
    } catch (err) {
      setModalBusy(false);
      setModalError(mapAuthError(err));
    }
  }

  async function sendResetFromProfile() {
    if (!state.user || !state.user.email || !window.BL_AUTH) {
      window.showToast('Please sign in first.', 'warning');
      return;
    }
    try {
      await window.BL_AUTH.sendPasswordResetEmail(state.user.email);
      window.showToast('Password reset link sent to ' + state.user.email, 'success');
    } catch (err) {
      window.showToast(mapAuthError(err), 'error');
    }
  }

  async function resendVerificationEmail() {
    if (!state.user) return window.showToast('Please sign in first.', 'warning');
    if (state.user.emailVerified) return window.showToast('Your email is already verified!', 'success');

    const now = Date.now();
    if (now < state.resendCooldownUntil) {
      const secs = Math.ceil((state.resendCooldownUntil - now) / 1000);
      return window.showToast('Please wait ' + secs + 's before requesting another verification email.', 'warning');
    }

    try {
      await state.user.sendEmailVerification();
      state.resendCooldownUntil = Date.now() + 45000;
      window.showToast('Verification email sent to ' + state.user.email + '. Check Inbox/Spam.', 'success');
    } catch (err) {
      window.showToast(mapAuthError(err), 'error');
    }
  }

  async function refreshVerificationStatus() {
    if (!state.user) return;
    try {
      await state.user.reload();
      state.user = window.BL_AUTH.currentUser;
      const verified = Boolean(state.user && state.user.emailVerified);
      state.profile = await Sync.saveUserProfile(state.user.uid, { emailVerified: verified });
      if (verified) {
        window.showToast('Email verified successfully!', 'success');
      } else {
        window.showToast('Email is not verified yet. Please click the link sent to your inbox.', 'info');
      }
      renderAccountView(state.activeAccountTab);
    } catch (err) {
      window.showToast('Could not refresh status: ' + mapAuthError(err), 'error');
    }
  }

  async function signOut() {
    if (!window.BL_AUTH) return;
    try {
      await window.BL_AUTH.signOut();
      state.user = null;
      state.profile = null;
      updateNavAuthUI();
      window.showToast('Signed out cleanly from BharatLens HQ.', 'info');
      const accView = document.getElementById('account-view');
      if (accView && accView.style.display !== 'none') {
        renderAccountView('library');
      }
    } catch (err) {
      window.showToast('Sign out failed: ' + mapAuthError(err), 'error');
    }
  }

  // ---------------------------------------------------------------------------
  // Account Dashboard Renderer (#account-view) — 4 Crisp Light-Theme Tabs
  // ---------------------------------------------------------------------------
  function getTier() {
    const t = (state.profile && state.profile.tier) || 'free';
    return TIER_META[t] ? t : 'free';
  }

  function getActiveTierMeta() {
    return TIER_META[getTier()];
  }

  function isProductUnlockedForUser(product) {
    if (!product) return false;
    if (window.BLStore && typeof window.BLStore.isProductUnlocked === 'function') {
      return window.BLStore.isProductUnlocked(product);
    }
    const price = Number(product.priceInr !== undefined ? product.priceInr : (product.price || 0)) || 0;
    if (price <= 0 || product.isFree || product.isFreeSample) return true;
    const unlockedIds = (state.profile && state.profile.unlockedProducts) || [];
    if (unlockedIds.indexOf(product.id) !== -1) return true;

    const rank = { free: 0, insider: 1, pro: 2, patron: 3 };
    const tier = getTier();
    if (product.includedInTier && rank[tier] >= rank[product.includedInTier]) return true;
    return false;
  }

  function setAccountTab(tabName) {
    const valid = ['library', 'orders', 'membership', 'profile'];
    state.activeAccountTab = valid.indexOf(tabName) !== -1 ? tabName : 'library';
    renderAccountView(state.activeAccountTab);
  }

  async function renderAccountView(requestedTab) {
    const container = document.getElementById('account-view');
    if (!container) return;

    if (requestedTab && ['library', 'orders', 'membership', 'profile'].indexOf(requestedTab) !== -1) {
      state.activeAccountTab = requestedTab;
    }

    if (!state.user) {
      container.innerHTML =
        '<div class="bl-card" style="max-width:680px;margin:28px auto;text-align:center;padding:38px 28px;">' +
          '<span class="bl-pill bl-pill--navy" style="margin-bottom:12px;">BHARATLENS HQ READER ACCOUNT</span>' +
          '<h1 style="font-family:var(--font-serif,\'Playfair Display\',serif);font-size:30px;color:#0B2545;margin-bottom:10px;">Your Digital Library, Orders & Membership Hub</h1>' +
          '<p style="color:#475569;font-size:15px;max-width:520px;margin:0 auto 22px;">Sign in or create a free account to access purchased Study Notes PDFs, Software Templates, Hard Copy courier tracking, and Membership billing.</p>' +
          '<div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">' +
            '<button type="button" class="bl-btn bl-btn--navy" onclick="BLAuth.openAuthModal(\'signin\')">Sign In</button>' +
            '<button type="button" class="bl-btn bl-btn--gold" onclick="BLAuth.openAuthModal(\'signup\')">Create Free Account →</button>' +
          '</div>' +
        '</div>';
      return;
    }

    const user = state.user;
    const profile = state.profile || await Sync.loadUserProfile(user.uid, user);
    state.profile = profile;
    const tierMeta = getActiveTierMeta();
    const verified = Boolean(user.emailVerified);
    const initials = U.getInitials(profile.name || user.displayName, user.email);
    const tab = state.activeAccountTab;

    const verifyBadgeHtml = verified
      ? '<span class="bl-pill bl-pill--emerald">✓ Email Verified</span>'
      : '<span class="bl-pill bl-pill--gold">⚠ Email Unverified</span>' +
        '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLAuth.resendVerificationEmail()">Verify / Resend Email</button>' +
        '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" onclick="BLAuth.refreshVerificationStatus()">Refresh</button>';

    let tabBodyHtml = '';

    // -----------------------------------------------------------------
    // TAB 1: My Digital Library
    // -----------------------------------------------------------------
    if (tab === 'library') {
      if (window.BLStore && typeof window.BLStore.init === 'function') {
        await window.BLStore.init();
      }
      const allProducts = (window.BLStore && typeof window.BLStore.getProducts === 'function')
        ? window.BLStore.getProducts()
        : [];
      const digitalCatalog = allProducts.filter(function (p) {
        return p.category === 'soft-digital' || p.category === 'software' ||
          p.categoryName === 'Soft Digital Products' || p.categoryName === 'Software' ||
          p.isFree || Number(p.priceInr || p.price || 0) === 0;
      });
      const unlockedList = digitalCatalog.filter(function (p) {
        return isProductUnlockedForUser(p);
      });

      const unlockedIds = (profile.unlockedProducts || []);

      if (unlockedList.length === 0) {
        tabBodyHtml =
          '<div class="bl-alert bl-alert--info">You haven\'t unlocked any Study Notes PDFs or Software items yet. Browse the BharatLens HQ Store or unlock everything with HQ Insider / Pro!</div>' +
          '<button type="button" class="bl-btn bl-btn--navy" onclick="BLApp && BLApp.navigate(\'store\')">Explore BharatLens HQ Store →</button>';
      } else {
        const rows = unlockedList.map(function (p) {
          let accessBadge = '<span class="bl-pill bl-pill--slate">Free Sample</span>';
          if (unlockedIds.indexOf(p.id) !== -1) {
            accessBadge = '<span class="bl-pill bl-pill--emerald">✓ Purchased</span>';
          } else if (Number(p.priceInr || p.price || 0) > 0 && tierMeta.id !== 'free') {
            accessBadge = '<span class="bl-pill bl-pill--gold">★ ' + U.esc(tierMeta.name) + ' Unlocked</span>';
          }
          return '<tr>' +
            '<td><strong>' + U.esc(p.shortTitle || p.title) + '</strong><div style="font-size:12px;color:#64748B;margin-top:2px;">' + U.esc(p.summary || '').slice(0, 110) + '</div></td>' +
            '<td><span class="bl-pill bl-pill--navy">' + U.esc(p.categoryName || p.category) + '</span><div style="font-size:12px;color:#475569;margin-top:4px;">' + U.esc(p.format || 'Digital PDF') + '</div></td>' +
            '<td>' + accessBadge + '</td>' +
            '<td style="white-space:nowrap;"><button type="button" class="bl-btn bl-btn--emerald bl-btn--sm" onclick="BLStore && BLStore.triggerDigitalDownload(\'' + U.esc(p.id) + '\')">⬇ Download PDF / File</button></td>' +
          '</tr>';
        }).join('');

        tabBodyHtml =
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
            '<div><h2 style="font-size:20px;color:#0B2545;">My Digital Library (' + unlockedList.length + ')</h2>' +
            '<p style="font-size:13px;color:#64748B;">Instant 1-click access to all your purchased PDFs, Software Templates, and active Membership downloads.</p></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" onclick="BLAnalytics && BLAnalytics.openIssueReportModal({productTitle:\'Digital Library Access\'})">⚠ Report Access Issue</button>' +
              '<button type="button" class="bl-btn bl-btn--outline bl-btn--sm" onclick="BLApp && BLApp.navigate(\'store\')">+ Browse Store</button>' +
            '</div>' +
          '</div>' +
          '<div class="bl-table-box">' +
            '<table class="bl-table">' +
              '<thead><tr><th>Product / Study Notes</th><th>Category & Format</th><th>Access Type</th><th>Download</th></tr></thead>' +
              '<tbody>' + rows + '</tbody>' +
            '</table>' +
          '</div>';
      }
    }

    // -----------------------------------------------------------------
    // TAB 2: My Orders & Shipping Tracking
    // -----------------------------------------------------------------
    else if (tab === 'orders') {
      const orders = await Sync.loadUserOrders(user.uid, user.email);
      if (!orders.length) {
        tabBodyHtml =
          '<h2 style="font-size:20px;color:#0B2545;margin-bottom:8px;">My Orders & Shipping Tracking</h2>' +
          '<div class="bl-alert bl-alert--info">No orders placed yet. Any Study Notes PDFs, Software, Hard Copy books, Services, or Memberships you purchase will appear here with full tracking.</div>' +
          '<button type="button" class="bl-btn bl-btn--navy" onclick="BLApp && BLApp.navigate(\'store\')">Visit BharatLens HQ Store →</button>';
      } else {
        const rows = orders.map(function (o) {
          let payBadge = '<span class="bl-pill bl-pill--emerald">✓ Paid</span>';
          if (o.paymentStatus === 'sandbox_preview') {
            payBadge = '<span class="bl-pill bl-pill--gold">Sandbox Preview (₹0)</span>';
          } else if (o.paymentStatus === 'pending_request') {
            payBadge = '<span class="bl-pill bl-pill--navy">Direct Request Sent</span>';
          } else if (o.paymentStatus === 'free') {
            payBadge = '<span class="bl-pill bl-pill--slate">Free Claim</span>';
          }

          let extraHtml = '';
          if (o.shippingAddress && o.shippingAddress.line1) {
            const s = o.shippingAddress;
            extraHtml = '<div style="margin-top:6px;padding:7px 9px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:7px;font-size:12px;color:#334155;">' +
              '<strong>Ship To:</strong> ' + U.esc(s.recipientName) + ' (' + U.esc(s.phone) + ')<br>' +
              U.esc(s.line1) + ', ' + U.esc(s.city) + ', ' + U.esc(s.state) + ' – <strong>' + U.esc(s.pin) + '</strong>' +
              (s.landmark ? ' • Near ' + U.esc(s.landmark) : '') +
            '</div>';
          } else if (o.serviceBrief && o.serviceBrief.brief) {
            extraHtml = '<div style="margin-top:6px;padding:7px 9px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:7px;font-size:12px;color:#334155;">' +
              '<strong>Brief:</strong> ' + U.esc(o.serviceBrief.brief.slice(0, 120)) +
            '</div>';
          }

          return '<tr>' +
            '<td><strong>' + U.esc(o.orderId) + '</strong><div style="font-size:12px;color:#64748B;">' + U.esc(U.formatDate(o.createdAt)) + '</div>' +
              (o.paymentId ? '<div style="font-size:11px;color:#475569;font-family:monospace;">Ref: ' + U.esc(o.paymentId) + '</div>' : '') +
            '</td>' +
            '<td><strong>' + U.esc(o.itemTitle) + '</strong>' + extraHtml + '</td>' +
            '<td><span class="bl-pill bl-pill--slate">' + U.esc(o.category || o.orderType) + '</span></td>' +
            '<td style="font-weight:800;white-space:nowrap;">' + U.esc(U.formatINR(o.totalInr, '₹0')) + '</td>' +
            '<td>' + payBadge + '</td>' +
            '<td><span class="bl-pill bl-pill--navy">' + U.esc(o.deliveryStatus || 'Confirmed') + '</span></td>' +
          '</tr>';
        }).join('');

        tabBodyHtml =
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
            '<div><h2 style="font-size:20px;color:#0B2545;margin-bottom:4px;">My Orders & Shipping Tracking (' + orders.length + ')</h2>' +
            '<p style="font-size:13px;color:#64748B;">Track all digital deliveries, membership activations, and Indian courier shipments. Support: <strong>contact@bharatlenshq.com</strong></p></div>' +
            '<button type="button" class="bl-btn bl-btn--ghost bl-btn--sm" onclick="BLAnalytics && BLAnalytics.openIssueReportModal({productTitle:\'Order / Shipping Support\'})">⚠ Need help? Report Delivery Issue</button>' +
          '</div>' +
          '<div class="bl-table-box">' +
            '<table class="bl-table">' +
              '<thead><tr><th>Order ID & Date</th><th>Item & Delivery Details</th><th>Category</th><th>Amount</th><th>Payment Status</th><th>Delivery / Courier</th></tr></thead>' +
              '<tbody>' + rows + '</tbody>' +
            '</table>' +
          '</div>';
      }
    }

    // -----------------------------------------------------------------
    // TAB 3: Membership & Billing
    // -----------------------------------------------------------------
    else if (tab === 'membership') {
      const benefitsHtml = tierMeta.benefits.map(function (b) {
        return '<li style="margin:6px 0;color:#1E293B;font-size:14px;">✓ ' + U.esc(b) + '</li>';
      }).join('');

      tabBodyHtml =
        '<div class="bl-grid-2" style="gap:20px;align-items:start;">' +
          '<div class="bl-card" style="border-top:4px solid #0B2545;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
              '<span style="font-size:12px;font-weight:800;color:#64748B;text-transform:uppercase;">Current Membership Plan</span>' +
              '<span class="bl-pill ' + tierMeta.pillClass + '">' + U.esc(tierMeta.name) + '</span>' +
            '</div>' +
            '<h2 style="font-family:var(--font-serif,\'Playfair Display\',serif);font-size:26px;color:#0B2545;margin-bottom:8px;">' + U.esc(tierMeta.name) + '</h2>' +
            '<p style="font-size:13px;color:#475569;margin-bottom:14px;">' +
              (tierMeta.id === 'free'
                ? 'Upgrade to HQ Insider or HQ Pro Research to auto-unlock every Study Notes PDF, Software Template & get up to 30% off Hard Copy books.'
                : 'Billing Cycle: <strong>' + U.esc(profile.tierBilling || 'Monthly') + '</strong>' + (profile.tierExpiresAt ? ' • Valid through <strong>' + U.esc(U.formatDate(profile.tierExpiresAt)) + '</strong>' : '')) +
            '</p>' +
            '<ul style="list-style:none;padding:0;margin:0 0 18px;">' + benefitsHtml + '</ul>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              '<button type="button" class="bl-btn bl-btn--gold" onclick="BLApp && BLApp.navigate(\'membership\')">' + (tierMeta.id === 'free' ? 'Upgrade Membership Plan →' : 'Compare / Switch Plans') + '</button>' +
              '<button type="button" class="bl-btn bl-btn--outline" onclick="BLAuth.setAccountTab(\'orders\')">View Billing Receipts</button>' +
            '</div>' +
          '</div>' +
          '<div class="bl-card" style="background:#FAFBFD;">' +
            '<h3 style="font-size:17px;color:#0B2545;margin-bottom:10px;">Active Member Perks Summary</h3>' +
            '<div class="bl-table-box" style="margin:0;">' +
              '<table class="bl-table">' +
                '<tbody>' +
                  '<tr><td><strong>Hard Copy Store Discount</strong></td><td><strong>' + tierMeta.discountPct + '% OFF</strong></td></tr>' +
                  '<tr><td><strong>Study Notes PDFs Auto-Unlock</strong></td><td>' + (tierMeta.id === 'free' ? 'Pay per PDF (₹29)' : '<span style="color:#15803D;font-weight:800;">✓ All Unlocked</span>') + '</td></tr>' +
                  '<tr><td><strong>Software & Templates Access</strong></td><td>' + ((tierMeta.id === 'pro' || tierMeta.id === 'patron') ? '<span style="color:#15803D;font-weight:800;">✓ Full Access</span>' : 'Upgrade to HQ Pro') + '</td></tr>' +
                  '<tr><td><strong>Courier Shipping Benefit</strong></td><td>' + (tierMeta.freeShipping ? '<span style="color:#15803D;font-weight:800;">✓ Always Free Priority</span>' : 'Free above ₹499') + '</td></tr>' +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    // -----------------------------------------------------------------
    // TAB 4: Profile & Security
    // -----------------------------------------------------------------
    else if (tab === 'profile') {
      const ship = profile.shippingAddress || {};
      const stateOpts = ['<option value="">Select Indian State / UT</option>'].concat(
        U.INDIAN_STATES.map(function (st) {
          return '<option value="' + U.esc(st) + '"' + (ship.state === st ? ' selected' : '') + '>' + U.esc(st) + '</option>';
        })
      ).join('');

      tabBodyHtml =
        '<div class="bl-grid-2" style="gap:22px;align-items:start;">' +
          '<form id="account-profile-form" class="bl-card" onsubmit="BLAuth.saveProfileForm(event)">' +
            '<h3 style="font-size:18px;color:#0B2545;margin-bottom:14px;">Personal Details & Default Shipping Address</h3>' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="prof-name">Full Name</label>' +
              '<input class="bl-input" id="prof-name" type="text" required value="' + U.esc(profile.name || user.displayName || '') + '" />' +
            '</div>' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="prof-phone">10-Digit Indian Mobile (+91)</label>' +
              '<div class="bl-input-group">' +
                '<span class="bl-input-prefix">+91</span>' +
                '<input class="bl-input" id="prof-phone" type="tel" maxlength="10" inputmode="numeric" value="' + U.esc(profile.phone10 || U.normalizeIndianMobile(profile.phone)) + '" placeholder="9876543210" />' +
              '</div>' +
              '<div style="font-size:11.5px;color:#64748B;margin-top:4px;">Pre-filled automatically for Razorpay OTP payment verification & SMS courier updates.</div>' +
            '</div>' +
            '<hr style="border:none;border-top:1px solid #E2E8F0;margin:16px 0;" />' +
            '<div style="font-size:13px;font-weight:800;color:#0B2545;margin-bottom:10px;">Default Indian Courier Address (for Hard Copy Orders)</div>' +
            '<div class="bl-field">' +
              '<label class="bl-label" for="prof-ship-line1">Flat / House No., Building & Street</label>' +
              '<input class="bl-input" id="prof-ship-line1" type="text" value="' + U.esc(ship.line1 || '') + '" placeholder="House / Flat No., Street, Locality" />' +
            '</div>' +
            '<div class="bl-grid-2">' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="prof-ship-city">City / District</label>' +
                '<input class="bl-input" id="prof-ship-city" type="text" value="' + U.esc(ship.city || '') + '" placeholder="e.g. New Delhi" />' +
              '</div>' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="prof-ship-pin">6-Digit PIN Code</label>' +
                '<input class="bl-input" id="prof-ship-pin" type="text" maxlength="6" inputmode="numeric" value="' + U.esc(ship.pin || '') + '" placeholder="110001" />' +
              '</div>' +
            '</div>' +
            '<div class="bl-grid-2">' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="prof-ship-state">State / Union Territory</label>' +
                '<select class="bl-select" id="prof-ship-state">' + stateOpts + '</select>' +
              '</div>' +
              '<div class="bl-field">' +
                '<label class="bl-label" for="prof-ship-landmark">Landmark (Optional)</label>' +
                '<input class="bl-input" id="prof-ship-landmark" type="text" value="' + U.esc(ship.landmark || '') + '" placeholder="Near Metro / Post Office" />' +
              '</div>' +
            '</div>' +
            '<button type="submit" class="bl-btn bl-btn--navy bl-btn--full" style="margin-top:6px;">Save Profile & Address</button>' +
          '</form>' +

          '<div class="bl-card">' +
            '<h3 style="font-size:18px;color:#0B2545;margin-bottom:14px;">Account Verification & Security</h3>' +
            '<div class="bl-table-box" style="margin-top:0;">' +
              '<table class="bl-table">' +
                '<tbody>' +
                  '<tr><td><strong>Email</strong></td><td>' + U.esc(user.email || '—') + '</td></tr>' +
                  '<tr><td><strong>Email Status</strong></td><td>' + (verified ? '<span class="bl-pill bl-pill--emerald">✓ Verified</span>' : '<span class="bl-pill bl-pill--gold">⚠ Pending Verification</span>') + '</td></tr>' +
                  '<tr><td><strong>Account Sync</strong></td><td>' + (profile.syncedToCloud ? '<span class="bl-pill bl-pill--emerald">✓ Cloud Synced</span>' : '<span class="bl-pill bl-pill--slate">Local Cache Ready</span>') + '</td></tr>' +
                  '<tr><td><strong>Member Since</strong></td><td>' + U.esc(U.formatDate(profile.createdAt)) + '</td></tr>' +
                '</tbody>' +
              '</table>' +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">' +
              (!verified ? '<button type="button" class="bl-btn bl-btn--gold bl-btn--full" onclick="BLAuth.resendVerificationEmail()">Send Verification Email</button>' +
                           '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" onclick="BLAuth.refreshVerificationStatus()">I\'ve Clicked Verification Link (Refresh)</button>' : '') +
              '<button type="button" class="bl-btn bl-btn--outline bl-btn--full" onclick="BLAuth.sendResetFromProfile()">Send Password Reset Email</button>' +
              '<button type="button" class="bl-btn bl-btn--danger bl-btn--full" onclick="BLAuth.signOut()">Sign Out of BharatLens HQ</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="bl-card" style="margin-bottom:22px;background:linear-gradient(125deg,#FFFFFF 0%,#F8FAFC 65%,#EFF6FF 100%);">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px;">' +
          '<div style="display:flex;align-items:center;gap:16px;">' +
            '<div class="bl-avatar" style="width:56px;height:56px;font-size:20px;">' + U.esc(initials) + '</div>' +
            '<div>' +
              '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
                '<h1 style="font-family:var(--font-serif,\'Playfair Display\',serif);font-size:26px;color:#0B2545;">' + U.esc(profile.name || user.displayName || 'BharatLens Reader') + '</h1>' +
                '<span class="bl-pill ' + tierMeta.pillClass + '">' + U.esc(tierMeta.name) + '</span>' +
              '</div>' +
              '<div style="font-size:13.5px;color:#475569;margin-top:3px;">' + U.esc(user.email || '') + (profile.phone ? ' • ' + U.esc(profile.phone) : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' + verifyBadgeHtml + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="bl-tabs" role="tablist">' +
        '<button type="button" class="bl-tab-btn ' + (tab === 'library' ? 'active' : '') + '" onclick="BLAuth.setAccountTab(\'library\')">📚 My Digital Library</button>' +
        '<button type="button" class="bl-tab-btn ' + (tab === 'orders' ? 'active' : '') + '" onclick="BLAuth.setAccountTab(\'orders\')">📦 My Orders & Shipping Tracking</button>' +
        '<button type="button" class="bl-tab-btn ' + (tab === 'membership' ? 'active' : '') + '" onclick="BLAuth.setAccountTab(\'membership\')">★ Membership & Billing</button>' +
        '<button type="button" class="bl-tab-btn ' + (tab === 'profile' ? 'active' : '') + '" onclick="BLAuth.setAccountTab(\'profile\')">⚙ Profile & Security</button>' +
      '</div>' +

      '<div id="account-tab-panel">' + tabBodyHtml + '</div>';
  }

  async function saveProfileForm(event) {
    event.preventDefault();
    if (!state.user) return;

    const name = (document.getElementById('prof-name').value || '').trim();
    const phoneRaw = (document.getElementById('prof-phone').value || '').trim();
    const line1 = (document.getElementById('prof-ship-line1').value || '').trim();
    const city = (document.getElementById('prof-ship-city').value || '').trim();
    const pin = (document.getElementById('prof-ship-pin').value || '').trim();
    const stateVal = (document.getElementById('prof-ship-state').value || '').trim();
    const landmark = (document.getElementById('prof-ship-landmark').value || '').trim();

    if (name.length < 2) return window.showToast('Please enter a valid full name.', 'warning');
    if (phoneRaw && !U.isValidIndianMobile(phoneRaw)) {
      return window.showToast('Please enter a valid 10-digit Indian mobile number.', 'warning');
    }
    if (pin && !U.isValidPin(pin)) {
      return window.showToast('PIN code must be a valid 6-digit Indian PIN code.', 'warning');
    }

    const phone10 = U.normalizeIndianMobile(phoneRaw);

    try {
      if (state.user.displayName !== name) {
        await state.user.updateProfile({ displayName: name }).catch(function () {});
      }
      state.profile = await Sync.saveUserProfile(state.user.uid, {
        name: name,
        phone: phone10 ? '+91' + phone10 : '',
        phone10: phone10,
        shippingAddress: {
          recipientName: name,
          phone: phone10,
          line1: line1,
          city: city,
          state: stateVal,
          pin: pin,
          landmark: landmark
        }
      });
      updateNavAuthUI();
      window.showToast('Profile & shipping address saved!', 'success');
      renderAccountView('profile');
    } catch (err) {
      window.showToast('Failed to save profile: ' + mapAuthError(err), 'error');
    }
  }

  // Expose public API
  window.BLAuth = {
    TIER_META: TIER_META,
    init: init,
    whenReady: function () { return readyPromise; },
    isLoggedIn: function () { return Boolean(state.user); },
    getUser: function () { return state.user; },
    getProfile: function () { return state.profile; },
    getTier: getTier,
    getActiveTierMeta: getActiveTierMeta,
    isProductUnlockedForUser: isProductUnlockedForUser,
    openAuthModal: openAuthModal,
    closeAuthModal: closeAuthModal,
    switchAuthTab: switchAuthTab,
    togglePasswordVisibility: togglePasswordVisibility,
    handleSignUp: handleSignUp,
    handleSignIn: handleSignIn,
    handleGoogleSignIn: handleGoogleSignIn,
    handleForgotSubmit: handleForgotSubmit,
    sendResetFromProfile: sendResetFromProfile,
    resendVerificationEmail: resendVerificationEmail,
    refreshVerificationStatus: refreshVerificationStatus,
    signOut: signOut,
    requireAuthForCheckout: requireAuthForCheckout,
    updateNavAuthUI: updateNavAuthUI,
    openAccountDashboard: openAccountDashboard,
    renderAccountView: renderAccountView,
    setAccountTab: setAccountTab,
    saveProfileForm: saveProfileForm
  };

  // Auto-init once DOM is interactive
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window, document);
