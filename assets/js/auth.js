/* ==========================================================================
   Barnacle & Bone — Auth: Google Identity Services + Email/Password (D1)
   + One-Click Showcase Demo fallback, for Owner (/owner) and Customer (/account).
   Email/password sessions live in HttpOnly cookies set by /api/auth/*; the
   sessionStorage marker below only drives the UI. Google client ID comes from
   GET /api/config (env.GOOGLE_CLIENT_ID), falling back to BARNACLE_CONFIG.
   ========================================================================== */
(function () {
  const OWNER_KEY = 'bb_owner_session_v1';
  const CUSTOMER_KEY = 'bb_customer_session_v1';

  const cfg = () => window.BARNACLE_CONFIG || {};
  const ownerEmail = () => String(cfg().OWNER_EMAIL || 'bbones.reservations@gmail.com').toLowerCase();
  const keyFor = (role) => (role === 'owner' ? OWNER_KEY : CUSTOMER_KEY);

  // Mirrors the server policy in functions/_shared/auth.js

  const PASSWORD_RULES = [
    { id: 'length', label: 'At least 10 characters', test: (p) => p.length >= 10 },
    { id: 'upper', label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
    { id: 'number', label: 'One number', test: (p) => /[0-9]/.test(p) },
    { id: 'symbol', label: 'One symbol (! # $ % …)', test: (p) => /[^A-Za-z0-9\s]/.test(p) }
  ];

  function passwordIssues(password) {
    const p = String(password == null ? '' : password);
    const issues = PASSWORD_RULES.filter((r) => !r.test(p)).map((r) => r.label.toLowerCase());
    if (p.length > 128) issues.push('at most 128 characters');
    return issues;
  }

  function decodeJwtPayload(token) {
    try {

      const base64 = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(atob(base64).split('').map((c) =>
        '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
      ).join(''));
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function getSession(key) {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const user = JSON.parse(raw);
      if (user && user.expiresAt && Date.now() > user.expiresAt) {

        sessionStorage.removeItem(key);
        return null;
      }
      return user;
    } catch {
      return null;
    }
  }

  function setSession(key, user) {
    try {
      if (user) sessionStorage.setItem(key, JSON.stringify(user));
      else sessionStorage.removeItem(key);
    } catch {}
  }


  /* ------------------------------------------------ Google Identity Services */
  let clientIdPromise = null;
  function getClientId() {
    if (!clientIdPromise) {
      const fallback = () => cfg().GOOGLE_CLIENT_ID || '';
      clientIdPromise = fetch('/api/config', { headers: { Accept: 'application/json' }, cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => (data && data.googleClientId) || fallback())
        .catch(fallback);
    }
    return clientIdPromise;
  }

  function waitForGis(timeoutMs) {
    return new Promise((resolve) => {
      const start = Date.now();

      (function check() {
        if (window.google && window.google.accounts && window.google.accounts.id) return resolve(true);
        if (Date.now() - start > timeoutMs) return resolve(false);
        setTimeout(check, 100);
      })();
    });
  }

  function scaffoldNote(el, html) {
    el.innerHTML =
      '<div class="google-scaffold-note">' +
      '  <span class="tide-dot" aria-hidden="true"></span>' +
      '  <span>' + html + '</span>' +
      '</div>';
  }


  function fetchPeopleProfile(clientId, hintEmail) {
    return new Promise((resolve, reject) => {
      const oauth2 = window.google && window.google.accounts && window.google.accounts.oauth2;
      if (!oauth2) return reject(new Error('Google OAuth2 token client unavailable'));
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/userinfo.profile',
        hint: hintEmail,
        prompt: '',
        callback: (tok) => {
          if (!tok || tok.error || !tok.access_token) return reject(new Error('People API access was not granted'));
          fetch('https://people.googleapis.com/v1/people/me?personFields=names,photos', {
            headers: { Authorization: 'Bearer ' + tok.access_token }
          })
            .then((res) => (res.ok ? res.json() : Promise.reject(new Error('People API HTTP ' + res.status))))
            .then((data) => resolve({

              name: data.names && data.names[0] && data.names[0].displayName,
              picture: data.photos && data.photos[0] && data.photos[0].url
            }))
            .catch(reject);
        },
        error_callback: (err) => reject(err)
      });
      tokenClient.requestAccessToken();
    });
  }

  function handleCredential(response, role, clientId, onSignedIn, onError) {
    const credential = response && response.credential;
    const p = decodeJwtPayload(credential);
    if (!p || !p.email || p.aud !== clientId) {
      if (onError) onError('Google did not return a usable sign-in. Please try again.');

      return;
    }
    const email = String(p.email).toLowerCase();
    if (role === 'owner' && (email !== ownerEmail() || p.email_verified === false)) {
      if (onError) onError(`${p.email} is not the authorized owner account (${ownerEmail()}).`);
      return;
    }

    const key = keyFor(role);
    const user = {
      name: p.name || p.given_name || email.split('@')[0],
      email,
      picture: p.picture || '',
      provider: 'google',
      role,
      sub: p.sub,

      expiresAt: p.exp ? p.exp * 1000 : null
    };
    if (role === 'owner') user.idToken = credential;

    setSession(key, user);
    if (onSignedIn) onSignedIn(user);

    if (cfg().ENABLE_PEOPLE_API) {
      fetchPeopleProfile(clientId, email)
        .then((profile) => {
          const merged = Object.assign({}, user, {
            name: profile.name || user.name,
            picture: profile.picture || user.picture,
            peopleApi: true
          });
          setSession(key, merged);

          if (onSignedIn) onSignedIn(merged);
        })
        .catch(() => {});
    }
  }

  async function initGoogleButton(containerId, role, onSignedIn, onError) {
    const el = document.getElementById(containerId);
    if (!el) return false;

    const clientId = await getClientId();
    if (!clientId) {
      scaffoldNote(el, 'Google Sign-In is ready but not configured — set the <code>GOOGLE_CLIENT_ID</code> environment variable in Cloudflare Pages. Use email or Demo Sign-In meanwhile.');
      return false;
    }


    const ready = await waitForGis(6000);
    if (!ready) {
      scaffoldNote(el, 'Google Sign-In could not load (blocked or offline). Use email or Demo Sign-In.');
      return false;
    }

    window.google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      auto_select: false,
      cancel_on_tap_outside: true,
      callback: (response) => handleCredential(response, role, clientId, onSignedIn, onError)
    });
    el.innerHTML = '';
    window.google.accounts.id.renderButton(el, {
      theme: 'filled_black',

      size: 'large',
      shape: 'pill',
      text: 'signin_with'
    });
    return true;
  }

  function disableGoogleAutoSelect() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      window.google.accounts.id.disableAutoSelect();
    }
  }

  /* ------------------------------------------------- Email / password (D1) */
  async function authRequest(path, body) {
    let res;

    let data = null;
    try {
      res = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body || {})
      });
    } catch {
      return { ok: false, status: 0, error: 'Could not reach the sign-in service. Check your connection, or use Google / Demo Sign-In.' };
    }
    if ((res.headers.get('content-type') || '').includes('application/json')) {
      try { data = await res.json(); } catch { data = null; }
    }
    if (!data) {
      return {

        ok: false,
        status: res.status,
        error: res.status === 404 || res.status === 405
          ? 'Email sign-in is offline on this preview. Use Google or Demo Sign-In.'
          : `Sign-in service error (HTTP ${res.status}).`
      };
    }
    return Object.assign({ ok: res.ok, status: res.status }, data);
  }

  function storePasswordUser(user) {
    const marker = {
      name: user.name,
      email: user.email,
      provider: 'password',
      role: user.role,

      expiresAt: user.expiresAt || null
    };
    setSession(keyFor(user.role), marker);
    return marker;
  }

  async function logoutRequest(role) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ role })
      });
    } catch {}
  }


  // Restores an email/password session from the HttpOnly cookie (or clears a stale marker).
  async function restoreSession(role) {
    const key = keyFor(role);
    const current = getSession(key);
    if (current && current.provider !== 'password') return current;
    try {
      const res = await fetch('/api/auth/me?role=' + encodeURIComponent(role), {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (res.status === 401) {
        if (current) setSession(key, null);
        return null;
      }

      if (!res.ok || !(res.headers.get('content-type') || '').includes('application/json')) return current;
      const data = await res.json();
      if (data && data.user) return storePasswordUser(data.user);
    } catch {}
    return current;
  }

  window.BarnacleAuth = {
    getOwner: () => getSession(OWNER_KEY),
    getCustomer: () => getSession(CUSTOMER_KEY),
    getClientId,
    getOwnerEmail: ownerEmail,
    PASSWORD_RULES,
    passwordIssues,

    getOwnerAuthHeaders() {

      const owner = getSession(OWNER_KEY);
      return owner && owner.idToken ? { Authorization: 'Bearer ' + owner.idToken } : {};
    },

    async loginWithPassword(email, password, role) {
      const r = await authRequest('/api/auth/login', { email, password, role });
      if (r.ok && r.user) storePasswordUser(r.user);
      return r;
    },

    async register({ name, email, password, role, setupToken }) {
      const r = await authRequest('/api/auth/register', { name, email, password, role, setupToken });
      if (r.ok && r.user) storePasswordUser(r.user);
      return r;
    },


    requestPasswordReset(email, role) {
      return authRequest('/api/auth/forgot-password', { email, role });
    },

    resetPassword(token, password) {
      return authRequest('/api/auth/reset-password', { token, password });
    },

    restoreSession,

    signInDemoOwner() {
      const owner = {
        name: 'Matt (Pier 14 Owner)',
        email: ownerEmail(),
        provider: 'demo-google',
        role: 'owner'

      };
      setSession(OWNER_KEY, owner);
      return owner;
    },

    signOutOwner() {
      const current = getSession(OWNER_KEY);
      setSession(OWNER_KEY, null);
      disableGoogleAutoSelect();
      return current && current.provider === 'password' ? logoutRequest('owner') : Promise.resolve();
    },

    signInDemoCustomer() {
      const customer = {
        name: 'Alex Rivera',
        email: 'alex.rivera@example.com',

        provider: 'demo-google',
        role: 'customer'
      };
      setSession(CUSTOMER_KEY, customer);
      return customer;
    },

    signOutCustomer() {
      const current = getSession(CUSTOMER_KEY);
      setSession(CUSTOMER_KEY, null);
      disableGoogleAutoSelect();
      return current && current.provider === 'password' ? logoutRequest('customer') : Promise.resolve();
    },

    initGoogleButton
  };

})();
