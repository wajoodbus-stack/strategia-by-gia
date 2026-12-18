// Vercel Serverless Function: Server-Side Founder Admin Passcode Verification
// Uses constant-time comparison against process.env.FOUNDER_ADMIN_PASSCODE so no
// admin secret or hash needs to be trusted on the client when hosted on Vercel.
import crypto from 'node:crypto';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const expected = String(process.env.FOUNDER_ADMIN_PASSCODE || '').trim();
  if (!expected) {
    return res.status(503).json({ configured: false, error: 'FOUNDER_ADMIN_PASSCODE not configured on server.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const candidate = String(body.passcode || '').trim();
    if (!candidate) {
      return res.status(400).json({ ok: false, error: 'Passcode is required.' });
    }

    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    const ok = crypto.timingSafeEqual(a, b);
    return res.status(ok ? 200 : 401).json({ ok, configured: true });
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid request body.' });
  }
}
