// Strict $0 Founder-Cost Daily AI Quota Guardrails & Self-Serve BYOK Engine
// Guarantees founder (Gia) NEVER pays out-of-pocket or handles user billing.

import { getUserStorageKey } from './userIsolation.js';

export const DAILY_FREE_AI_LIMIT = 8;
const BYOK_GEMINI_SUFFIX = 'byok_gemini_key';
const BYOK_JSEARCH_SUFFIX = 'byok_jsearch_key';
const QUOTA_SUFFIX = 'daily_quota';
const PLATFORM_METRICS_KEY = 'strategia_platform_quota_telemetry_v1';

function getTodayBucket() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD UTC
}

export function getPersonalByokKeys(uid) {
  try {
    const geminiKey = localStorage.getItem(getUserStorageKey(uid, BYOK_GEMINI_SUFFIX)) || '';
    const jsearchKey = localStorage.getItem(getUserStorageKey(uid, BYOK_JSEARCH_SUFFIX)) || '';
    return {
      geminiKey: geminiKey.trim(),
      jsearchKey: jsearchKey.trim(),
      hasPersonalGemini: geminiKey.trim().length > 12,
      hasPersonalJSearch: jsearchKey.trim().length > 10,
    };
  } catch {
    return { geminiKey: '', jsearchKey: '', hasPersonalGemini: false, hasPersonalJSearch: false };
  }
}

export function savePersonalByokKeys(uid, { geminiKey, jsearchKey }) {
  try {
    if (geminiKey !== undefined) {
      const k = String(geminiKey || '').trim();
      const storageKey = getUserStorageKey(uid, BYOK_GEMINI_SUFFIX);
      if (k) localStorage.setItem(storageKey, k);
      else localStorage.removeItem(storageKey);
    }
    if (jsearchKey !== undefined) {
      const k = String(jsearchKey || '').trim();
      const storageKey = getUserStorageKey(uid, BYOK_JSEARCH_SUFFIX);
      if (k) localStorage.setItem(storageKey, k);
      else localStorage.removeItem(storageKey);
    }
    return getPersonalByokKeys(uid);
  } catch {
    return getPersonalByokKeys(uid);
  }
}

export function getDailyQuotaState(uid) {
  const today = getTodayBucket();
  const byok = getPersonalByokKeys(uid);
  let used = 0;
  let actions = [];
  try {
    const raw = localStorage.getItem(getUserStorageKey(uid, QUOTA_SUFFIX));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.date === today) {
        used = Math.max(0, Number(parsed.used) || 0);
        actions = Array.isArray(parsed.actions) ? parsed.actions : [];
      }
    }
  } catch {}

  const remaining = byok.hasPersonalGemini ? Infinity : Math.max(0, DAILY_FREE_AI_LIMIT - used);
  return {
    date: today,
    limit: DAILY_FREE_AI_LIMIT,
    used,
    remaining,
    unlimited: byok.hasPersonalGemini,
    exhausted: !byok.hasPersonalGemini && used >= DAILY_FREE_AI_LIMIT,
    utilizationPct: byok.hasPersonalGemini ? 0 : Math.min(100, Math.round((used / DAILY_FREE_AI_LIMIT) * 100)),
    actions,
    byok,
  };
}

export function consumeDailyAiCredit(uid, actionLabel = 'AI Action') {
  const current = getDailyQuotaState(uid);
  if (current.unlimited) {
    recordPlatformTelemetry(actionLabel, true);
    return { allowed: true, state: current };
  }
  if (current.used >= DAILY_FREE_AI_LIMIT) {
    return { allowed: false, state: current };
  }
  const nextUsed = current.used + 1;
  const nextActions = [
    { label: actionLabel, at: new Date().toISOString() },
    ...(current.actions || []),
  ].slice(0, 20);

  try {
    localStorage.setItem(
      getUserStorageKey(uid, QUOTA_SUFFIX),
      JSON.stringify({ date: current.date, used: nextUsed, actions: nextActions })
    );
  } catch {}
  recordPlatformTelemetry(actionLabel, false);

  return {
    allowed: true,
    state: getDailyQuotaState(uid),
  };
}

function recordPlatformTelemetry(actionLabel, isByok) {
  try {
    const today = getTodayBucket();
    const raw = localStorage.getItem(PLATFORM_METRICS_KEY);
    const prev = raw ? JSON.parse(raw) : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    const base = prev.date === today ? prev : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    if (isByok) base.byokCallsToday += 1;
    else base.freeCallsToday += 1;
    base.log = [{ action: actionLabel, mode: isByok ? 'BYOK ($0)' : 'Free Tier ($0)', at: new Date().toISOString() }, ...(base.log || [])].slice(0, 30);
    localStorage.setItem(PLATFORM_METRICS_KEY, JSON.stringify(base));
  } catch {}
}

export function recordJSearchCacheHit() {
  try {
    const today = getTodayBucket();
    const raw = localStorage.getItem(PLATFORM_METRICS_KEY);
    const prev = raw ? JSON.parse(raw) : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    const base = prev.date === today ? prev : { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
    base.jsearchCacheHits = (base.jsearchCacheHits || 0) + 1;
    localStorage.setItem(PLATFORM_METRICS_KEY, JSON.stringify(base));
  } catch {}
}

export function getPlatformQuotaTelemetry() {
  const today = getTodayBucket();
  try {
    const raw = localStorage.getItem(PLATFORM_METRICS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.date === today) return parsed;
  } catch {}
  return { date: today, freeCallsToday: 0, byokCallsToday: 0, jsearchCacheHits: 0, log: [] };
}
