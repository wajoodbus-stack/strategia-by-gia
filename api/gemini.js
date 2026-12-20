// Vercel Serverless Function: Secure Server-Side Gemini AI Proxy for StrateGia
// Enforces Origin allowlist, IP-anchored per-session rate limiting (cannot be spoofed by rotating x-strategia-uid),
// hard global daily free-tier circuit breaker, and complete server-side PII/clearance scrubbing.
import {
  enforceOrigin,
  getVerifiedClientIp,
  scrubServerPromptPii,
} from './_security.js';

const ALLOWED_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

const MAX_PROMPT_CHARS = 52000;
const SESSION_LIMIT = Math.max(1, Number(process.env.SESSION_FREE_AI_LIMIT || process.env.DAILY_FREE_AI_LIMIT) || 8);
const IP_HARD_SESSION_LIMIT = SESSION_LIMIT * 2; // Prevents bypassing session limit by rotating x-strategia-uid from one IP
const SESSION_WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour sliding session window
const GLOBAL_DAILY_SAFE_CAP = Math.max(20, Number(process.env.GLOBAL_DAILY_FREE_CAP) || 180);

const userSessionTimestamps = new Map();
const ipSessionTimestamps = new Map();
let globalDay = '';
let globalCallsToday = 0;
let globalCooldownUntil = 0;

function getClientKeys(req) {
  const ip = getVerifiedClientIp(req);
  const uid = String(req.headers['x-strategia-uid'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  // Always anchor bucket to verified server IP so forged UIDs cannot bypass rate limits
  return {
    ipKey: ip,
    userKey: uid ? `${ip}::${uid}` : ip,
  };
}

function getNextUtcMidnightMs() {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.getTime();
}

function syncGlobalDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (globalDay !== today) {
    globalDay = today;
    globalCallsToday = 0;
  }
}

function getWindow(map, key, now = Date.now()) {
  const cutoff = now - SESSION_WINDOW_MS;
  const arr = (map.get(key) || []).filter((t) => t > cutoff);
  if (arr.length) map.set(key, arr);
  else map.delete(key);
  return arr;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!enforceOrigin(req, res)) return;

  const envKey = String(process.env.GEMINI_API_KEY || '').trim();
  const now = Date.now();
  syncGlobalDay();

  const { ipKey, userKey } = getClientKeys(req);
  const windowHits = getWindow(userSessionTimestamps, userKey, now);
  const ipHits = getWindow(ipSessionTimestamps, ipKey, now);

  if (req.method === 'GET') {
    const globalBlocked = globalCooldownUntil > now || globalCallsToday >= GLOBAL_DAILY_SAFE_CAP;
    const ipBlocked = ipHits.length >= IP_HARD_SESSION_LIMIT;
    const resetAt =
      globalCooldownUntil > now
        ? globalCooldownUntil
        : globalCallsToday >= GLOBAL_DAILY_SAFE_CAP
          ? getNextUtcMidnightMs()
          : ipBlocked
            ? Math.min(...ipHits) + SESSION_WINDOW_MS
            : windowHits.length >= SESSION_LIMIT
              ? Math.min(...windowHits) + SESSION_WINDOW_MS
              : null;
    return res.status(200).json({
      configured: Boolean(envKey),
      mode: 'vercel-proxy',
      defaultModel: 'gemini-2.5-flash-lite',
      dailyFreeLimit: SESSION_LIMIT,
      dailyFreeRemaining: globalBlocked || ipBlocked ? 0 : Math.max(0, SESSION_LIMIT - windowHits.length),
      resetAt,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!envKey) {
    return res.status(503).json({
      error: 'StrateGia AI is currently paused while server credentials are being configured.',
      code: 'KEY_UNCONFIGURED',
    });
  }

  // 1. Hard Global Free-Tier Circuit Breaker
  if (globalCooldownUntil > now || globalCallsToday >= GLOBAL_DAILY_SAFE_CAP) {
    const resetAt = globalCooldownUntil > now ? globalCooldownUntil : getNextUtcMidnightMs();
    return res.status(429).json({
      error: 'StrateGia AI is recharging for the next session to stay within capacity. Please check back when the timer resets.',
      code: 'DAILY_QUOTA_EXCEEDED',
      reason: 'capacity',
      resetAt,
    });
  }

  // 2. IP-Anchored + Per-User 4-Hour Sliding Session Limit
  if (ipHits.length >= IP_HARD_SESSION_LIMIT) {
    const resetAt = Math.min(...ipHits) + SESSION_WINDOW_MS;
    return res.status(429).json({
      error: 'Session capacity reached for this network. Your next session will open shortly.',
      code: 'DAILY_QUOTA_EXCEEDED',
      reason: 'session_limit',
      resetAt,
    });
  }
  if (windowHits.length >= SESSION_LIMIT) {
    const resetAt = Math.min(...windowHits) + SESSION_WINDOW_MS;
    return res.status(429).json({
      error: `You reached your ${SESSION_LIMIT}-action AI session limit. Your next session will open shortly.`,
      code: 'DAILY_QUOTA_EXCEEDED',
      reason: 'session_limit',
      resetAt,
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const rawPrompt = String(body.prompt || '').trim();
    const prompt = scrubServerPromptPii(rawPrompt);
    const preferredModel = ALLOWED_MODELS.includes(body.model) ? body.model : 'gemini-2.5-flash-lite';
    const wantJson = body.responseMimeType !== 'text/plain';
    const useGoogleSearch = Boolean(body.useGoogleSearch);

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }
    if (prompt.length > MAX_PROMPT_CHARS) {
      return res.status(413).json({ error: 'Prompt exceeds maximum allowed length.' });
    }

    const candidates = [...new Set([preferredModel, ...ALLOWED_MODELS])];
    let lastError = 'Gemini request failed.';
    let lastStatus = 502;
    let sawRateOrQuota = false;

    for (const model of candidates) {
      const attempts = useGoogleSearch ? [true, false] : [false];
      for (const withSearch of attempts) {
        try {
          const reqBody = {
            contents: [{ parts: [{ text: prompt }] }],
            ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
            ...(wantJson && !withSearch ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
          };

          const upstream = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': envKey,
              },
              body: JSON.stringify(reqBody),
            }
          );

          const data = await upstream.json().catch(() => ({}));
          if (!upstream.ok) {
            lastStatus = upstream.status;
            lastError = data?.error?.message || `Gemini HTTP ${upstream.status}`;
            if (upstream.status === 429 || /resource_exhausted|quota|rate limit|billing/i.test(lastError)) {
              sawRateOrQuota = true;
            }
            if (withSearch && upstream.status === 400) continue;
            if ([429, 500, 502, 503, 504, 404].includes(upstream.status) || /high demand|overloaded|temporarily|unavailable/i.test(lastError)) {
              break;
            }
            return res.status(upstream.status).json({ error: lastError });
          }

          if (userSessionTimestamps.size > 4000) userSessionTimestamps.clear();
          if (ipSessionTimestamps.size > 4000) ipSessionTimestamps.clear();
          userSessionTimestamps.set(userKey, [...windowHits, now]);
          ipSessionTimestamps.set(ipKey, [...ipHits, now]);
          globalCallsToday += 1;

          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const groundingSources = chunks
            .map((c) => c?.web)
            .filter((w) => w?.uri)
            .slice(0, 5)
            .map((w) => ({ title: w.title || w.uri, url: w.uri }));

          return res.status(200).json({
            text: rawText,
            modelUsed: model,
            grounded: withSearch && groundingSources.length > 0,
            groundingSources,
            dailyFreeRemaining: Math.max(0, SESSION_LIMIT - (windowHits.length + 1)),
          });
        } catch (err) {
          lastError = err?.message || 'Upstream network error';
        }
      }
    }

    if (sawRateOrQuota || lastStatus === 429) {
      globalCooldownUntil = Date.now() + 2 * 60 * 60 * 1000;
      return res.status(429).json({
        error: 'StrateGia AI reached its free-tier capacity and is recharging for the next session.',
        code: 'DAILY_QUOTA_EXCEEDED',
        reason: 'capacity',
        resetAt: globalCooldownUntil,
      });
    }

    return res.status(lastStatus >= 400 ? lastStatus : 503).json({ error: lastError });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Invalid JSON request body.' });
  }
}
