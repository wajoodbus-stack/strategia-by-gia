// Vercel Serverless Function: Secure Server-Side Gemini AI Proxy for StrateGia by Gia
// Keeps GEMINI_API_KEY 100% server-side in Vercel Environment Variables (never exposed to GitHub or browsers).

const ALLOWED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

const MAX_PROMPT_CHARS = 45000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();

  // Lightweight health/capability check so the frontend knows whether the Vercel server-side proxy is active
  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(apiKey),
      mode: 'vercel-proxy',
      defaultModel: 'gemini-3.5-flash-lite',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!apiKey) {
    return res.status(503).json({
      error: 'Server GEMINI_API_KEY is not configured in Vercel Environment Variables yet.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const prompt = String(body.prompt || '').trim();
    const preferredModel = ALLOWED_MODELS.includes(body.model) ? body.model : 'gemini-3.5-flash-lite';
    const wantJson = body.responseMimeType !== 'text/plain';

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
      try {
        const upstream = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              ...(wantJson ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
            }),
          }
        );

        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) {
          lastStatus = upstream.status;
          lastError = data?.error?.message || `Gemini HTTP ${upstream.status}`;
          if ([429, 500, 502, 503, 504, 404].includes(upstream.status) || /high demand|overloaded|temporarily|unavailable/i.test(lastError)) {
            continue;
          }
          return res.status(upstream.status).json({ error: lastError });
        }

        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return res.status(200).json({
          text: rawText,
          modelUsed: model,
        });
      } catch (err) {
        lastError = err?.message || 'Upstream network error';
      }
    }

    return res.status(lastStatus >= 400 ? lastStatus : 503).json({ error: lastError });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Invalid JSON request body.' });
  }
}
