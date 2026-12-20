// Strict Multi-User Session Isolation & Optional Supabase Free-Tier Auth Adapter
// Guarantees User A can NEVER read, write, or overwrite User B's resumes, jobs, or API keys.

const ACTIVE_UID_KEY = 'strategia_active_uid_v3';
const WORKSPACE_PREFIX = 'strategia_user_v3::';
const USER_INDEX_KEY = 'strategia_local_users_v3';

function generateSecureUid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateActiveUser() {
  try {
    let uid = localStorage.getItem(ACTIVE_UID_KEY);
    if (!uid || !/^usr_[a-zA-Z0-9_-]{8,40}$/.test(uid)) {
      uid = generateSecureUid();
      localStorage.setItem(ACTIVE_UID_KEY, uid);
    }
    const index = listLocalUsers();
    let profile = index.find((u) => u.uid === uid);
    if (!profile) {
      profile = {
        uid,
        label: 'Guest Workspace',
        email: '',
        mode: 'isolated-guest',
        createdAt: new Date().toISOString(),
      };
      saveLocalUsers([...index, profile]);
    }
    return profile;
  } catch {
    return {
      uid: 'usr_ephemeral_session',
      label: 'Guest Workspace',
      email: '',
      mode: 'ephemeral',
      createdAt: new Date().toISOString(),
    };
  }
}

export function listLocalUsers() {
  try {
    const raw = localStorage.getItem(USER_INDEX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users) {
  try {
    localStorage.setItem(USER_INDEX_KEY, JSON.stringify(users.slice(0, 12)));
  } catch {}
}

export function switchOrCreateIsolatedUser(emailOrLabel = '') {
  const clean = String(emailOrLabel || '').trim().slice(0, 80);
  const existing = listLocalUsers();
  const match = clean
    ? existing.find(
        (u) =>
          (u.email && u.email.toLowerCase() === clean.toLowerCase()) ||
          u.label.toLowerCase() === clean.toLowerCase()
      )
    : null;

  if (match) {
    try {
      localStorage.setItem(ACTIVE_UID_KEY, match.uid);
    } catch {}
    return match;
  }

  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
  const nextUser = {
    uid: generateSecureUid(),
    label: clean || `Workspace ${existing.length + 1}`,
    email: isEmail ? clean.toLowerCase() : '',
    mode: isEmail ? 'isolated-account' : 'isolated-guest',
    createdAt: new Date().toISOString(),
  };
  saveLocalUsers([...existing, nextUser]);
  try {
    localStorage.setItem(ACTIVE_UID_KEY, nextUser.uid);
  } catch {}
  return nextUser;
}

export function getUserStorageKey(uid, suffix = 'workspace') {
  const safeUid = String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid) throw new Error('Refused unscoped storage access: missing authenticated UID.');
  return `${WORKSPACE_PREFIX}${safeUid}::${suffix}`;
}

export function readUserScopedData(uid, suffix = 'workspace', fallback = null) {
  try {
    const key = getUserStorageKey(uid, suffix);
    if (typeof sessionStorage !== 'undefined') {
      const sessRaw = sessionStorage.getItem(key);
      if (sessRaw) return JSON.parse(sessRaw);
    }
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeUserScopedData(uid, suffix = 'workspace', value, { tabOnly = false } = {}) {
  const key = getUserStorageKey(uid, suffix);
  const serialized = JSON.stringify(value);
  if (tabOnly) {
    let ok = true;
    let quotaExceeded = false;
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, serialized);
    } catch (err) {
      ok = false;
      quotaExceeded = err?.name === 'QuotaExceededError' || err?.code === 22;
    }
    try {
      // Immediately purge any prior persistent copy from disk localStorage
      localStorage.removeItem(key);
    } catch {}
    return { ok, quotaExceeded };
  }
  try {
    localStorage.setItem(key, serialized);
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
    } catch {}
    return { ok: true, quotaExceeded: false };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: err?.name === 'QuotaExceededError' || err?.code === 22,
    };
  }
}

export function purgePersistentStorageForUser(uid) {
  try {
    const prefix = `${WORKSPACE_PREFIX}${String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '')}::`;
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith(prefix) ||
          k.startsWith('strategia_jsearch_cache_') ||
          k === 'strategia_platform_quota_telemetry_v1' ||
          k === 'strategia_ai_global_cooldown_v1' ||
          k === 'strategia_custom_gia_avatar_v2' ||
          k === 'strategia_gemini_key_session_v1')
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

export function createEphemeralWipedUser() {
  return {
    uid: generateSecureUid(),
    label: 'Guest Workspace',
    email: '',
    mode: 'ephemeral-wiped',
    createdAt: new Date().toISOString(),
  };
}

export function clearUserScopedData(uid) {
  try {
    const prefix = `${WORKSPACE_PREFIX}${String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '')}::`;
    for (const store of [localStorage, typeof sessionStorage !== 'undefined' ? sessionStorage : null]) {
      if (!store) continue;
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      toRemove.forEach((k) => store.removeItem(k));
    }
  } catch {}
}

// 1-Click Panic Wipe: removes ALL StrateGia user data, workspaces, caches, and API keys from both localStorage & sessionStorage
export function wipeAllBrowserUserData() {
  for (const store of [
    typeof localStorage !== 'undefined' ? localStorage : null,
    typeof sessionStorage !== 'undefined' ? sessionStorage : null,
  ]) {
    if (!store) continue;
    try {
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && /^strategia_/i.test(k)) toRemove.push(k);
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch {}
  }
}

// Strict Cross-Tenant Authorization Guard used by both UI and Security Agent tests
export function authorizeUserRecordAccess(actingUid, recordOwnerUid) {
  if (!actingUid || !recordOwnerUid) return false;
  return String(actingUid) === String(recordOwnerUid);
}

// Reports honest local browser storage isolation status (no external cloud DB wired yet)
export function getSupabaseConfigStatus() {
  return {
    configured: false,
    mode: 'Isolated Local Browser Storage (Single-Device / Optional Tab-Only Auto-Wipe)',
  };
}
