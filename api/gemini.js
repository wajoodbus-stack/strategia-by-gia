// Vercel Serverless Function: Secure Server-Side Gemini AI Proxy for StrateGia by Gia
// Keeps platform GEMINI_API_KEY 100% server-side, enforces strict per-UID/IP daily free quota
// ($0 founder cost guarantee), supports personal BYOK keys without consuming platform quota,
// and optionally enables Google Search Grounding for live 2026+ labor-market intelligence.

const ALLOWED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

const MAX_PROMPT_CHARS = 52000;
const DAILY_LIMIT = Math.max(1, Number(process.env.DAILY_FREE_AI_LIMIT) || 8);

// In-memory sliding 24h rate limiter bucketed by (YYYY-MM-DD::uid-or-ip)
const quotaBuckets = new Map();

function getClientBucketKey(req) {
  const today = new Date().toISOString().slice(0, 10);
  const uid = String(req.headers['x-strategia-uid'] || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const fwd = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  return `${today}::${uid || fwd}`;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const envKey = String(process.env.GEMINI_API_KEY || '').trim();

  if (req.method === 'GET') {
    const key = getClientBucketKey(req);
    const used = quotaBuckets.get(key) || 0;
    return res.status(200).json({
      configured: Boolean(envKey),
      mode: 'vercel-proxy',
      defaultModel: 'gemini-3.5-flash-lite',
      dailyFreeLimit: DAILY_LIMIT,
      dailyFreeRemaining: Math.max(0, DAILY_LIMIT - used),
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const personalKey = String(req.headers['x-user-gemini-key'] || '').trim();
  const apiKey = personalKey || envKey;

  if (!apiKey) {
    return res.status(503).json({
      error: 'Server GEMINI_API_KEY is not configured yet. Add your own free Google AI Studio key to unlock unlimited AI for $0.',
      code: 'KEY_UNCONFIGURED',
    });
  }

  // Enforce strict daily free quota on platform key (BYOK personal keys bypass platform quota!)
  const bucketKey = getClientBucketKey(req);
  if (!personalKey) {
    const used = quotaBuckets.get(bucketKey) || 0;
    if (used >= DAILY_LIMIT) {
      return res.status(429).json({
        error: `Daily complimentary AI limit (${DAILY_LIMIT}/${DAILY_LIMIT}) reached. Bring your own free Google AI Studio key for unlimited access at $0.`,
        code: 'DAILY_QUOTA_EXCEEDED',
        dailyLimit: DAILY_LIMIT,
      });
    }
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const prompt = String(body.prompt || '').trim();
    const preferredModel = ALLOWED_MODELS.includes(body.model) ? body.model : 'gemini-3.5-flash-lite';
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

    for (const model of candidates) {
      // Try with Google Search Grounding if requested (without responseMimeType conflict if needed)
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
                'x-goog-api-key': apiKey,
              },
              body: JSON.stringify(reqBody),
            }
          );

          const data = await upstream.json().catch(() => ({}));
          if (!upstream.ok) {
            lastStatus = upstream.status;
            lastError = data?.error?.message || `Gemini HTTP ${upstream.status}`;
            if (withSearch && upstream.status === 400) continue; // retry cleanly without search tool
            if ([429, 500, 502, 503, 504, 404].includes(upstream.status) || /high demand|overloaded|temporarily|unavailable/i.test(lastError)) {
              break; // try next model
            }
            return res.status(upstream.status).json({ error: lastError });
          }

          if (!personalKey) {
            if (quotaBuckets.size > 4000) quotaBuckets.clear();
            quotaBuckets.set(bucketKey, (quotaBuckets.get(bucketKey) || 0) + 1);
          }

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
            dailyFreeRemaining: personalKey ? null : Math.max(0, DAILY_LIMIT - (quotaBuckets.get(bucketKey) || 0)),
          });
        } catch (err) {
          lastError = err?.message || 'Upstream network error';
        }
      }
    }

    return res.status(lastStatus >= 400 ? lastStatus : 503).json({ error: lastError });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Invalid JSON request body.' });
  }
}
