// Vercel Serverless Function: Server-Side Founder Admin Passcode Verification & HttpOnly Session Cookie
// Uses constant-time comparison against process.env.FOUNDER_ADMIN_PASSCODE + HMAC-SHA256 HttpOnly cookie.
import crypto from 'node:crypto';
import {
  enforceOrigin,
  getVerifiedClientIp,
  checkIpRateLimit,
  createAdminSessionCookie,
  clearAdminSessionCookie,
  verifyAdminSessionCookie,
} from './_security.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!enforceOrigin(req, res)) return;

  const expected = String(process.env.FOUNDER_ADMIN_PASSCODE || '').trim();
  if (!expected) {
    return res.status(503).json({ configured: false, ok: false, error: 'FOUNDER_ADMIN_PASSCODE not configured on server.' });
  }

  // Verify existing HttpOnly signed session cookie
  if (req.method === 'GET') {
    const ok = verifyAdminSessionCookie(req, expected);
    return res.status(200).json({ configured: true, ok });
  }

  // Logout: expire HttpOnly cookie
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearAdminSessionCookie());
    return res.status(200).json({ configured: true, ok: true });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  // Strict brute-force rate limit (8 attempts per 15 minutes per IP)
  const rl = checkIpRateLimit('admin-auth', getVerifiedClientIp(req), { limit: 8, windowMs: 15 * 60 * 1000 });
  if (!rl.allowed) {
    return res.status(429).json({ configured: true, ok: false, error: 'Too many authentication attempts. Try again in 15 minutes.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const candidate = String(body.passcode || '').trim();
    if (!candidate) {
      return res.status(400).json({ configured: true, ok: false, error: 'Passcode is required.' });
    }

    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    const ok = crypto.timingSafeEqual(a, b);
    if (ok) {
      res.setHeader('Set-Cookie', createAdminSessionCookie(expected));
    }
    return res.status(ok ? 200 : 401).json({ ok, configured: true });
  } catch {
    return res.status(400).json({ configured: true, ok: false, error: 'Invalid request body.' });
  }
}
