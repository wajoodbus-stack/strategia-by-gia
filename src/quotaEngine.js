// Claude/ChatGPT-Style AI Session Cooldown & Hard Free-Tier Safety Shutoff
// Automatically pauses live AI calls before any paid billing can ever occur,
// showing a calm countdown until the next session opens (4-hour sliding window).

import { getUserStorageKey } from './userIsolation.js';
import { getPrivacySafeStorage, isTabOnlyStorageActive } from './privacyShield.js';

export const SESSION_AI_LIMIT = 8;
export const DAILY_FREE_AI_LIMIT = SESSION_AI_LIMIT;
export const SESSION_WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour sliding session window
export const GLOBAL_SAFETY_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2-hour cooldown if upstream 429 hits

const QUOTA_SUFFIX = 'session_quota_v2';
const GLOBAL_COOLDOWN_KEY = 'strategia_ai_global_cooldown_v1';
const PLATFORM_METRICS_KEY = 'strategia_platform_quota_telemetry_v1';

function readSafeItem(key) {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const s = sessionStorage.getItem(key);
      if (s !== null) return s;
    }
    if (!isTabOnlyStorageActive() && typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {}
  return null;
}

function writeSafeItem(key, val) {
  try {
    const store = getPrivacySafeStorage();
    if (store) store.setItem(key, val);
    if (isTabOnlyStorageActive() && typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {}
}

function removeSafeItem(key) {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {}
}

// Strip parenthetical employer/company names (e.g. "Auto-Tailor (Acme Corp)" -> "Auto-Tailor") so company names never leak into telemetry
function sanitizeActionLabel(label = 'AI Action') {
  return String(label || 'AI Action')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 60) || 'AI Action';
}

function getTodayBucket() {
  return new Date().toISOString().slice(0, 10);
}

export function formatCooldownRemaining(resetAtMs, nowMs = Date.now()) {
  if (!resetAtMs || resetAtMs <= nowMs) return 'ready now';
  const diffMin = Math.max(1, Math.ceil((resetAtMs - nowMs) / 60000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function formatResetClockTime(resetAtMs) {
  if (!resetAtMs) return '';
  try {
    return new Date(resetAtMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function readGlobalCooldown() {
  try {
    const raw = readSafeItem(GLOBAL_COOLDOWN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.resetAt && Number(parsed.resetAt) > Date.now()) {
      return { resetAt: Number(parsed.resetAt), reason: String(parsed.reason || 'capacity') };
    }
    removeSafeItem(GLOBAL_COOLDOWN_KEY);
  } catch {}
  return null;
}

// Trips an immediate hard AI shutoff whenever Gemini hits free-tier capacity (429 / RESOURCE_EXHAUSTED)
export function triggerAiSessionCooldown(uid, { resetAt = null, reason = 'capacity' } = {}) {
  const targetReset = Number(resetAt) > Date.now() ? Number(resetAt) : Date.now() + GLOBAL_SAFETY_COOLDOWN_MS;
  writeSafeItem(GLOBAL_COOLDOWN_KEY, JSON.stringify({ resetAt: targetReset, reason }));
  return getDailyQuotaState(uid);
}

// Backwards-compatible stubs (personal BYOK UI removed per founder preference)
export function getPersonalByokKeys() {
  return { geminiKey: '', jsearchKey: '', hasPersonalGemini: false, hasPersonalJSearch: false };
}

export function savePersonalByokKeys() {
  return getPersonalByokKeys();
}

export function getDailyQuotaState(uid) {
  const now = Date.now();
  const cutoff = now - SESSION_WINDOW_MS;
  let timestamps = [];
  let actions = [];

  try {
    const raw = readSafeItem(getUserStorageKey(uid, QUOTA_SUFFIX));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.timestamps)) {
        timestamps = parsed.timestamps.map(Number).filter((t) => Number.isFinite(t) && t > cutoff);
      }
      if (Array.isArray(parsed?.actions)) {
        actions = parsed.actions;
      }
    }
  } catch {}

  const used = timestamps.length;
  const remaining = Math.max(0, SESSION_AI_LIMIT - used);
  const globalPause = readGlobalCooldown();

  const userExhausted = used >= SESSION_AI_LIMIT;
  const userResetAt = userExhausted && timestamps.length ? Math.min(...timestamps) + SESSION_WINDOW_MS : null;

  const globalPaused = Boolean(globalPause && globalPause.resetAt > now);
  const exhausted = userExhausted || globalPaused;

  let resetAt = null;
  let pauseReason = null;
  if (globalPaused && (!userResetAt || globalPause.resetAt >= userResetAt)) {
    resetAt = globalPause.resetAt;
    pauseReason = globalPause.reason || 'capacity';
  } else if (userExhausted) {
    resetAt = userResetAt;
    pauseReason = 'session_limit';
  }

  return {
    date: getTodayBucket(),
    limit: SESSION_AI_LIMIT,
    used,
    remaining: exhausted ? 0 : remaining,
    unlimited: false,
    exhausted,
    resetAt,
    resetInLabel: resetAt ? formatCooldownRemaining(resetAt, now) : '',
    resetClockLabel: resetAt ? formatResetClockTime(resetAt) : '',
    pauseReason,
    utilizationPct: Math.min(100, Math.round((used / SESSION_AI_LIMIT) * 100)),
    actions,
    byok: getPersonalByokKeys(),
  };
}

export function consumeDailyAiCredit(uid, actionLabel = 'AI Action') {
  const current = getDailyQuotaState(uid);
  if (current.exhausted) {
    return { allowed: false, state: current };
  }

  const cleanLabel = sanitizeActionLabel(actionLabel);
  const now = Date.now();
  const cutoff = now - SESSION_WINDOW_MS;
  let timestamps = [];
  try {
    const raw = readSafeItem(getUserStorageKey(uid, QUOTA_SUFFIX));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.timestamps)) {
        timestamps = parsed.timestamps.map(Number).filter((t) => Number.isFinite(t) && t > cutoff);
      }
    }
  } catch {}

  const nextTimestamps = [...timestamps, now];
  const nextActions = [{ label: cleanLabel, at: new Date(now).toISOString() }, ...(current.actions || [])].slice(0, 20);

  writeSafeItem(
    getUserStorageKey(uid, QUOTA_SUFFIX),
    JSON.stringify({ timestamps: nextTimestamps, actions: nextActions })
  );

  recordPlatformTelemetry(cleanLabel, false);

  return {
    allowed: true,
    state: getDailyQuotaState(uid),
  };
}

function recordPlatformTelemetry(actionLabel, isByok) {
  try {
    const today = getTodayBucket();
    const raw = readSafeItem(PLATFORM_METRICS_KEY);
    const prev = raw ? JSON.parse(raw) : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    const base = prev.date === today ? prev : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    if (isByok) base.byokCallsToday += 1;
    else base.freeCallsToday += 1;
    base.log = [{ action: sanitizeActionLabel(actionLabel), mode: 'Session Guard', at: new Date().toISOString() }, ...(base.log || [])].slice(0, 30);
    writeSafeItem(PLATFORM_METRICS_KEY, JSON.stringify(base));
  } catch {}
}

export function recordJSearchCacheHit() {
  try {
    const today = getTodayBucket();
    const raw = readSafeItem(PLATFORM_METRICS_KEY);
    const prev = raw ? JSON.parse(raw) : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    const base = prev.date === today ? prev : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    base.jsearchCacheHits = (base.jsearchCacheHits || 0) + 1;
    writeSafeItem(PLATFORM_METRICS_KEY, JSON.stringify(base));
  } catch {}
}

export function getPlatformQuotaTelemetry() {
  const today = getTodayBucket();
  try {
    const raw = readSafeItem(PLATFORM_METRICS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.date === today) return parsed;
  } catch {}
  return { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
}

