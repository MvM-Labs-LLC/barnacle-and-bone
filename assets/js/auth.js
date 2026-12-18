/* ==========================================================================
   Barnacle & Bone — Google Auth Scaffolding + One-Click Showcase Demo Auth
   Supports real Google Identity Services (when GOOGLE_CLIENT_ID is set)
   AND instant Demo Owner / Demo Customer Sign-In for prospective clients.
   ========================================================================== */
(function () {
  const OWNER_KEY = 'bb_owner_session_v1';
  const CUSTOMER_KEY = 'bb_customer_session_v1';

  function decodeJwtPayload(token) {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(atob(base64).split('').map(c =>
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
      return raw ? JSON.parse(raw) : null;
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

  function initGoogleButton(containerId, role, onSignedIn) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const clientId = (window.BARNACLE_CONFIG && window.BARNACLE_CONFIG.GOOGLE_CLIENT_ID) || '';
    if (clientId && window.google && window.google.accounts && window.google.accounts.id) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          const payload = decodeJwtPayload(response.credential);
          if (payload) {
            const user = {
              name: payload.name || 'Google User',
              email: payload.email || 'bbones.reservations@gmail.com',
              provider: 'google',
              role
            };
            setSession(role === 'owner' ? OWNER_KEY : CUSTOMER_KEY, user);
            if (onSignedIn) onSignedIn(user);
          }
        }
      });
      window.google.accounts.id.renderButton(el, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'signin_with'
      });
    } else {
      el.innerHTML =
        '<div class="google-scaffold-note">' +
        '  <span class="tide-dot" aria-hidden="true"></span>' +
        '  <span>Google Identity Services ready — set <code>GOOGLE_CLIENT_ID</code> in <code>assets/js/store.js</code> to enable live Google OAuth, or use Demo Sign-In below.</span>' +
        '</div>';
    }
  }

  window.BarnacleAuth = {
    getOwner: () => getSession(OWNER_KEY),
    getCustomer: () => getSession(CUSTOMER_KEY),

    signInDemoOwner() {
      const owner = {
        name: 'Matt (Pier 14 Owner)',
        email: 'bbones.reservations@gmail.com',
        provider: 'demo-google',
        role: 'owner'
      };
      setSession(OWNER_KEY, owner);
      return owner;
    },

    signOutOwner() {
      setSession(OWNER_KEY, null);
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
      setSession(CUSTOMER_KEY, null);
    },

    initGoogleButton
  };
})();
