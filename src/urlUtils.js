// Strict URL sanitizer preventing javascript:, data:, vbscript: XSS vectors
export function sanitizeUrl(raw, fallback = 'https://www.linkedin.com/jobs/') {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  const normalized = /^www\./i.test(s) ? `https://${s}` : s;
  try {
    const u = new URL(normalized);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {}
  return fallback;
}
