// Vercel Serverless Function: Secure Server-Side Gemini AI Proxy for StrateGia
// Enforces BOTH a per-user 4-hour sliding session limit AND a hard global daily free-tier
// safety ceiling so live AI automatically pauses before any paid billing can ever occur.

const ALLOWED_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
];

const MAX_PROMPT_CHARS = 52000;
const SESSION_LIMIT = Math.max(1, Number(process.env.SESSION_FREE_AI_LIMIT || process.env.DAILY_FREE_AI_LIMIT) || 8);
const SESSION_WINDOW_MS = 4 * 60 * 60 * 1000; // 4-hour sliding session window
// Hard global daily cap kept safely below Google AI Studio free-tier limits so billing is never triggered
const GLOBAL_DAILY_SAFE_CAP = Math.max(20, Number(process.env.GLOBAL_DAILY_FREE_CAP) || 180);

// In-memory sliding 4h buckets per user + global daily counter + upstream 429 circuit breaker
const userSessionTimestamps = new Map();
let globalDay = '';
let globalCallsToday = 0;
let globalCooldownUntil = 0;

function getClientId(req) {
  const uid = String(req.headers['x-strategia-uid'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const fwd = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  return uid || fwd;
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

function getUserWindow(clientId, now = Date.now()) {
  const cutoff = now - SESSION_WINDOW_MS;
  const arr = (userSessionTimestamps.get(clientId) || []).filter((t) => t > cutoff);
  if (arr.length) userSessionTimestamps.set(clientId, arr);
  else userSessionTimestamps.delete(clientId);
  return arr;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const envKey = String(process.env.GEMINI_API_KEY || '').trim();
  const now = Date.now();
  syncGlobalDay();

  const clientId = getClientId(req);
  const windowHits = getUserWindow(clientId, now);

  if (req.method === 'GET') {
    const globalBlocked = globalCooldownUntil > now || globalCallsToday >= GLOBAL_DAILY_SAFE_CAP;
    const resetAt =
      globalCooldownUntil > now
        ? globalCooldownUntil
        : globalCallsToday >= GLOBAL_DAILY_SAFE_CAP
          ? getNextUtcMidnightMs()
          : windowHits.length >= SESSION_LIMIT
            ? Math.min(...windowHits) + SESSION_WINDOW_MS
            : null;
    return res.status(200).json({
      configured: Boolean(envKey),
      mode: 'vercel-proxy',
      defaultModel: 'gemini-2.5-flash-lite',
      dailyFreeLimit: SESSION_LIMIT,
      dailyFreeRemaining: globalBlocked ? 0 : Math.max(0, SESSION_LIMIT - windowHits.length),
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

  // 1. Hard Global Free-Tier Circuit Breaker (NEVER exceed free tier!)
  if (globalCooldownUntil > now || globalCallsToday >= GLOBAL_DAILY_SAFE_CAP) {
    const resetAt = globalCooldownUntil > now ? globalCooldownUntil : getNextUtcMidnightMs();
    return res.status(429).json({
      error: 'StrateGia AI is recharging for the next session to stay within capacity. Please check back when the timer resets.',
      code: 'DAILY_QUOTA_EXCEEDED',
      reason: 'capacity',
      resetAt,
    });
  }

  // 2. Per-User 4-Hour Sliding Session Limit (Claude/ChatGPT style)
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
function scrubServerPromptPii(text) {
  return String(text || '')
    .replace(
      /\b(?:active\s+|current\s+|eligible\s+for\s+|interim\s+|dod\s+|doe\s+|dhs\s+|ic\s+)?(?:ts\s*\/\s*sci(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|top\s+secret(?:\s*\/\s*sci)?(?:\s+clearance)?(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|secret\s+(?:security\s+)?clearance|active\s+secret\b|confidential\s+(?:security\s+)?clearance|public\s+trust(?:\s+(?:clearance|suitability|tier\s*\d|moderate|high))?|security\s+clearance(?:\s*[:\-]\s*(?:active\s+)?(?:top\s+secret|ts\/sci|secret|public\s+trust|confidential))?|(?:ci|full[- ]?scope|counterintelligence|lifestyle)\s+polygraph|\bq\s+clearance\b|\bl\s+clearance\b|\bsf[- ]?86\b)\b/gi,
      '[SECURITY_CREDENTIAL]'
    )
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED_PHONE]')
    .replace(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/gi, '[REDACTED_PROFILE]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_ID]')
    .replace(
      /\b\d{1,6}\s+[A-Za-z0-9.\-'\s]{2,42}\b(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Court|Ct\.?|Way|Place|Pl\.?|Circle|Cir\.?|Parkway|Pkwy\.?|Terrace|Ter\.?|Trail|Trl\.?|Highway|Hwy\.?|Pike)\b(?:\s*,?\s*(?:Apt\.?|Apartment|Unit|Suite|Ste\.?|Floor|Fl\.?|#)\s*[A-Za-z0-9-]+)?/gi,
      '[REDACTED_ADDRESS]'
    );
}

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
          userSessionTimestamps.set(clientId, [...windowHits, now]);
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

    // If all free models reported quota/rate exhaustion, trip the global 2-hour cooldown shutoff!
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

