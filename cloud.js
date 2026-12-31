/**
 * StarLedger Cloud Sync (Supabase Auth + Row-Level Security Private Vault)
 * Zero external CDN dependencies — works directly over 5G with strict per-user RLS isolation.
 */
(function (global) {
  const SUPABASE_URL = 'https://jrdgxerchksdnqicnnur.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_9YbEQr27d6jU7wdl1koVKg_61T3sOgL';
  const SESSION_KEY = 'starledger_sb_session_v1';

  let pushTimer = null;
  let syncing = false;

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(sess) {
    if (!sess) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  }

  function getUser() {
    const s = loadSession();
    return s && s.user ? s.user : null;
  }

  function authHeaders(token = null) {
    const h = {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }

  async function ensureValidToken() {
    const s = loadSession();
    if (!s || !s.access_token) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (s.expires_at && s.expires_at - nowSec > 90) {
      return s.access_token;
    }
    if (!s.refresh_token) return s.access_token;
    try {
      const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ refresh_token: s.refresh_token }),
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data.access_token) {
        const next = {
          access_token: data.access_token,
          refresh_token: data.refresh_token || s.refresh_token,
          expires_at: data.expires_at || (nowSec + (data.expires_in || 3600)),
          user: data.user || s.user,
        };
        saveSession(next);
        return next.access_token;
      }
    } catch (_) {}
    return s.access_token;
  }

  async function signUp(email, password) {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email: email.trim(), password }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.msg || data.error_description || data.message || '注册失败');
    }
    if (data.access_token && data.user) {
      saveSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
        user: data.user,
      });
      return { ok: true, needsConfirm: false, user: data.user };
    }
    return { ok: true, needsConfirm: true, user: data.user || null };
  }

  async function signIn(email, password) {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email: email.trim(), password }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error_description || data.msg || data.message || '邮箱或密码不正确');
    }
    saveSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (data.expires_in || 3600)),
      user: data.user,
    });
    return { ok: true, user: data.user };
  }

  async function signOut() {
    const s = loadSession();
    if (s && s.access_token) {
      fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(s.access_token),
      }).catch(() => {});
    }
    saveSession(null);
    if (global.StarEngine && global.StarEngine.setUserScope) {
      global.StarEngine.setUserScope(null);
    }
  }

  async function pullVault() {
    const user = getUser();
    if (!user) return { ok: false, reason: 'not_logged_in' };
    const token = await ensureValidToken();
    if (!token) return { ok: false, reason: 'token_expired' };

    const resp = await fetch(
      `${SUPABASE_URL}/rest/v1/user_ledger_vault?user_id=eq.${encodeURIComponent(user.id)}&select=payload,updated_at`,
      { headers: authHeaders(token) }
    );
    if (!resp.ok) throw new Error('云端读取失败');
    const rows = await resp.json();
    if (Array.isArray(rows) && rows.length > 0 && rows[0].payload && Array.isArray(rows[0].payload.transactions)) {
      return { ok: true, hasCloud: true, payload: rows[0].payload, updated_at: rows[0].updated_at };
    }
    return { ok: true, hasCloud: false };
  }

  async function pushVault(storeObj) {
    const user = getUser();
    if (!user || syncing) return { ok: false };
    const token = await ensureValidToken();
    if (!token) return { ok: false };
    syncing = true;
    try {
      const resp = await fetch(`${SUPABASE_URL}/rest/v1/user_ledger_vault`, {
        method: 'POST',
        headers: {
          ...authHeaders(token),
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          user_id: user.id,
          payload: storeObj,
          updated_at: new Date().toISOString(),
        }),
      });
      return { ok: resp.ok };
    } catch (_) {
      return { ok: false };
    } finally {
      syncing = false;
    }
  }

  function schedulePush(storeObj) {
    if (!getUser()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushVault(storeObj).then((r) => {
        if (r.ok && typeof global.onCloudSyncState === 'function') global.onCloudSyncState('synced');
      });
    }, 700);
  }

  global.StarCloud = {
    getUser,
    signUp,
    signIn,
    signOut,
    pullVault,
    pushVault,
    schedulePush,
  };
})(window);
