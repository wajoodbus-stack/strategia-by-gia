// Vercel Serverless Backend Route: JSearch (Google for Jobs via RapidAPI)
// Enforces Origin validation, IP rate limiting, 12-hour query caching, and server-only API credentials.
import { enforceOrigin, getVerifiedClientIp, checkIpRateLimit } from './_security.js';

const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const queryCache = new Map();

function normalizeCacheKey({ query, location, datePosted }) {
  return [
    String(query || '').toLowerCase().trim().replace(/\s+/g, ' '),
    String(location || '').toLowerCase().trim().replace(/\s+/g, ' '),
    String(datePosted || 'month').toLowerCase().trim(),
  ].join('||');
}

function mapDatePosted(days) {
  const n = Number(days) || 30;
  if (n <= 1) return 'today';
  if (n <= 3) return '3days';
  if (n <= 7) return 'week';
  if (n <= 30) return 'month';
  return 'all';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!enforceOrigin(req, res)) return;

  const envKey = String(process.env.JSEARCH_RAPIDAPI_KEY || '').trim();

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(envKey),
      mode: envKey ? 'vercel-jsearch-cached' : 'zero-key-fallback',
      cacheEntries: queryCache.size,
      cacheTtlHours: 12,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const rl = checkIpRateLimit('jsearch', getVerifiedClientIp(req), { limit: 25, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Too many search requests. Please try again in a few minutes.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    if (!envKey) {
      return res.status(200).json({
        jobs: [],
        cached: false,
        skipped: true,
        reason: 'JSEARCH_RAPIDAPI_KEY not configured; client uses Direct ATS + public feeds automatically.',
      });
    }

    const query = String(body.query || '').trim().slice(0, 120);
    const location = String(body.location || 'United States').trim().slice(0, 60);
    const datePosted = mapDatePosted(body.maxAgeDays);
    if (!query) {
      return res.status(400).json({ error: 'Missing query parameter.' });
    }

    const cacheKey = normalizeCacheKey({ query, location, datePosted });
    const cached = queryCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return res.status(200).json({
        jobs: cached.jobs,
        cached: true,
        cacheKey,
      });
    }

    const qFull = location && !query.toLowerCase().includes(location.toLowerCase()) ? `${query} in ${location}` : query;
    const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(qFull)}&page=1&num_pages=2&date_posted=${encodeURIComponent(datePosted)}`;

    const upstream = await fetch(url, {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': envKey,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!upstream.ok) {
      return res.status(200).json({
        jobs: [],
        cached: false,
        warning: `JSearch HTTP ${upstream.status} — using Direct ATS & public feeds automatically.`,
      });
    }

    const payload = await upstream.json();
    const now = Date.now();
    const mapped = (payload?.data || []).slice(0, 25).map((j) => {
      const pubMs = j.job_posted_at_timestamp ? j.job_posted_at_timestamp * 1000 : Date.parse(j.job_posted_at_datetime_utc || '');
      const daysAgo = pubMs ? Math.max(0, Math.floor((now - pubMs) / 86400000)) : 7;
      const sal =
        j.job_min_salary && j.job_max_salary
          ? `$${Number(j.job_min_salary).toLocaleString()} - $${Number(j.job_max_salary).toLocaleString()}`
          : 'Check posting';
      const applyUrl = j.job_apply_link || j.job_google_link || '';
      const publisher = j.job_publisher || 'JSearch';
      return {
        id: `jsearch-${j.job_id || Math.random().toString(36).slice(2, 10)}`,
        source: `Live · JSearch (${publisher})`,
        ats: publisher,
        verifiedDirect: Boolean(j.job_apply_is_direct),
        company: j.employer_name || 'Company',
        title: j.job_title || 'Role',
        location: j.job_is_remote
          ? 'Remote (US)'
          : [j.job_city, j.job_state, j.job_country].filter(Boolean).join(', ') || location,
        workMode: j.job_is_remote ? 'Remote' : /hybrid/i.test(j.job_description || '') ? 'Hybrid' : 'On-Site',
        salary: sal,
        applyUrl,
        hiringContact: `Hiring Team at ${j.employer_name || 'Company'}`,
        postedAt: pubMs ? new Date(pubMs).toISOString() : new Date().toISOString(),
        daysAgo,
        description: String(j.job_description || '').slice(0, 2800),
      };
    });

    if (queryCache.size > 120) {
      const firstKey = queryCache.keys().next().value;
      queryCache.delete(firstKey);
    }
    queryCache.set(cacheKey, { ts: Date.now(), jobs: mapped });

    return res.status(200).json({
      jobs: mapped,
      cached: false,
      cacheKey,
    });
  } catch (err) {
    return res.status(200).json({
      jobs: [],
      cached: false,
      warning: err?.message || 'JSearch temporarily unavailable — using Direct ATS & public feeds.',
    });
  }
}
