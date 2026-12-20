// Shared Serverless Security, Origin Guard, IP Rate Limiter, DNS-Resolving SSRF Shield,
// Signed Admin Session Cookie & Server-Side PII Scrubber for StrateGia /api/* endpoints.
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

const rateBuckets = new Map();

export function getVerifiedClientIp(req) {
  const realIp = String(req?.headers?.['x-real-ip'] || '').trim();
  const fwd = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  const sock = String(req?.socket?.remoteAddress || '').trim();
  return realIp || fwd || sock || 'unknown';
}

export function isOriginAllowed(req) {
  const origin = String(req?.headers?.origin || '').trim();
  const referer = String(req?.headers?.referer || '').trim();
  const host = String(req?.headers?.host || '').toLowerCase().trim();

  // Direct same-origin server fetches or health checks without Origin/Referer on GET
  const checkUrl = origin || referer;
  if (!checkUrl) {
    return req?.method === 'GET';
  }

  let parsed;
  try {
    parsed = new URL(checkUrl);
  } catch {
    return false;
  }

  const reqHost = parsed.host.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  // Same-origin match
  if (host && reqHost === host) return true;

  // Explicit env allowlist (comma-separated origins)
  const extra = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (extra.includes(parsed.origin.toLowerCase())) return true;

  // Official StrateGia origins ONLY (exact GitHub Pages origin, exact Vercel deployment env hosts, and local dev)
  if (parsed.protocol === 'https:' && hostname === 'wajoodbus-stack.github.io') return true;
  const vercelHosts = [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
    .map((v) => String(v || '').replace(/^https?:\/\//i, '').toLowerCase().trim())
    .filter(Boolean);
  if (parsed.protocol === 'https:' && vercelHosts.includes(reqHost)) return true;
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && ['http:', 'https:'].includes(parsed.protocol)) {
    return true;
  }

  return false;
}

export function enforceOrigin(req, res) {
  if (!isOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden origin.' });
    return false;
  }
  return true;
}

export function checkIpRateLimit(bucketName, key, { limit = 30, windowMs = 10 * 60 * 1000 } = {}) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const fullKey = `${bucketName}::${String(key || 'anon')}`;
  if (rateBuckets.size > 5000) rateBuckets.clear();
  const prev = (rateBuckets.get(fullKey) || []).filter((ts) => ts > cutoff);
  if (prev.length >= limit) {
    const resetAt = Math.min(...prev) + windowMs;
    return { allowed: false, remaining: 0, resetAt };
  }
  const next = [...prev, now];
  rateBuckets.set(fullKey, next);
  return { allowed: true, remaining: Math.max(0, limit - next.length), resetAt: null };
}

// Comprehensive IPv4 & IPv6 private/loopback/link-local/metadata/CGNAT/mapped-IP detector
export function isPrivateOrReservedIp(rawIp = '') {
  const ip = String(rawIp || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;

  // IPv4-mapped IPv6 (e.g., ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) return isPrivateOrReservedIp(tail);
    const hexParts = tail.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (Number.isFinite(hi) && Number.isFinite(lo)) {
        const v4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateOrReservedIp(v4);
      }
    }
    return true;
  }

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true; // IETF / TEST-NET-1
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && parts[2] === 100))) return true; // Benchmark / TEST-NET-2
    if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & Reserved (224.0.0.0 - 255.255.255.255)
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (/^(?:fc|fd)/i.test(ip)) return true; // Unique local fc00::/7
    if (/^fe[89ab]/i.test(ip)) return true; // Link-local fe80::/10
    if (/^ff/i.test(ip)) return true; // Multicast ff00::/8
    if (ip.startsWith('2001:db8:')) return true; // Documentation
    if (ip.startsWith('100::')) return true; // Discard-only
    return false;
  }

  return true;
}

export function isBlockedHostnameSyntax(hostname = '') {
  // Strip surrounding brackets and any trailing DNS root dot (e.g. "localhost.")
  const h = String(hostname || '').toLowerCase().trim().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.lan') ||
    h.endsWith('.home')
  ) {
    return true;
  }
  // Reject integer/hex/octal obfuscated IPv4 literals (e.g., 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) return true;
  if (h.split('.').every((seg) => /^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(seg))) {
    if (!net.isIPv4(h) || h.split('.').some((seg) => /^0\d/.test(seg) || /^0x/i.test(seg))) {
      return true;
    }
  }
  if (net.isIP(h)) {
    return isPrivateOrReservedIp(h);
  }
  return false;
}

// Validates HTTPS-only public URL + resolves DNS to verify EVERY returned A/AAAA record is public (blocks DNS rebinding!)
export async function assertSafePublicHttpsUrl(rawUrl, { resolveDns = true } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Malformed URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Only public https:// URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Error('Non-standard ports are not allowed.');
  }
  if (isBlockedHostnameSyntax(parsed.hostname)) {
    throw new Error('Blocked private or internal hostname.');
  }

  if (resolveDns && !net.isIP(parsed.hostname.replace(/^\[|\]$/g, ''))) {
    const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
    if (!records || !records.length) {
      throw new Error('Hostname did not resolve.');
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error('Blocked private or reserved resolved IP address.');
      }
    }
  }

  return parsed;
}

// Server-side PII & security clearance scrubber aligned 1:1 with src/privacyShield.js
const CONTEXTUAL_ZIP_RX =
  /(\b(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC|ZIP(?:\s+Code)?|Postal(?:\s+Code)?)\s*,?\s*)\b\d{5}(?:-\d{4})?\b|\b\d{5}-\d{4}\b/gi;

export function scrubServerPromptPii(text = '') {
  return String(text || '')
    .replace(
      /\b(?:active\s+|current\s+|eligible\s+for\s+|interim\s+|dod\s+|doe\s+|dhs\s+|ic\s+|nato\s+)?(?:ts\s*\/\s*sci(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|top[- ]secret(?:\s*\/\s*sci)?(?:\s+clearance)?(?:\s+with\s+(?:ci|full[- ]?scope|lifestyle)?\s*poly(?:graph)?)?|ts\s+clearance|sci[- ]?eligible|ts[- ]?eligible|yankee\s+white(?:\s+clearance)?|sap\s*\/\s*sar(?:\s+program)?(?:\s+access)?|secret[- ]level(?:\s+(?:dod|security))?(?:\s+clearance)?|secret\s+(?:security\s+)?clearance|nato\s+secret(?:\s+clearance)?|active\s+secret\b|confidential\s+(?:security\s+)?clearance|public\s+trust(?:\s+(?:clearance|suitability|tier\s*\d|moderate|high))?|security\s+clearance(?:\s*[:\-]\s*(?:active\s+)?(?:top[- ]secret|ts\/sci|secret|public\s+trust|confidential))?|(?:ci|full[- ]?scope|counterintelligence|lifestyle)\s+polygraph|\b(?:doe\s+)?q[- ]?cleared\b|\b(?:doe\s+)?l[- ]?cleared\b|\bq\s+clearance\b|\bl\s+clearance\b|\bsf[- ]?86\b)\b/gi,
      '[SECURITY_CREDENTIAL]'
    )
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED_PHONE]')
    .replace(/\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?(?:\d[\s.-]?){7,13}\d\b/g, '[REDACTED_PHONE]')
    .replace(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/gi, '[REDACTED_PROFILE]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_ID]')
    .replace(/\b(?:date\s+of\s+birth|d\.?o\.?b\.?)\s*[:\-]?\s*(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/gi, '[REDACTED_DOB]')
    .replace(/\b(?:passport|driver'?s?\s+license|dl|ssn|social\s+security)\s*(?:#|no\.?|number)?\s*[:\-]?\s*[A-Za-z0-9-]{5,18}\b/gi, '[REDACTED_ID]')
    .replace(
      /\b\d{1,6}\s+[A-Za-z0-9.\-'\s]{2,42}\b(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Court|Ct\.?|Way|Place|Pl\.?|Circle|Cir\.?|Parkway|Pkwy\.?|Terrace|Ter\.?|Trail|Trl\.?|Highway|Hwy\.?|Pike)\b(?:\s*,?\s*(?:Apt\.?|Apartment|Unit|Suite|Ste\.?|Floor|Fl\.?|#)\s*[A-Za-z0-9-]+)?/gi,
      '[REDACTED_ADDRESS]'
    )
    .replace(/\b(?:Apt\.?|Apartment|Unit|Suite|Ste\.?)\s*[A-Za-z0-9-]+\b/gi, '[REDACTED_UNIT]')
    .replace(/\bP\.?\s*O\.?\s*Box\s+\d+\b/gi, '[REDACTED_ADDRESS]')
    .replace(CONTEXTUAL_ZIP_RX, (_, prefix) => (prefix ? `${prefix}[REDACTED_ZIP]` : '[REDACTED_ZIP]'));
}

// HMAC-SHA256 Signed HttpOnly Session Cookie helpers for /api/admin-auth
const ADMIN_COOKIE_NAME = 'strategia_admin_sess';
const ADMIN_SESSION_TTL_SEC = 4 * 60 * 60; // 4 hours

function getAdminSigningKey(passcode) {
  const secret = String(process.env.ADMIN_SESSION_SECRET || passcode || '').trim();
  return crypto.createHash('sha256').update(`strategia-admin-cookie-v1::${secret}`).digest();
}

export function createAdminSessionCookie(passcode) {
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SEC;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', getAdminSigningKey(passcode)).update(payload).digest('hex');
  const token = `${payload}.${sig}`;
  return `${ADMIN_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${ADMIN_SESSION_TTL_SEC}`;
}

export function clearAdminSessionCookie() {
  return `${ADMIN_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

export function verifyAdminSessionCookie(req, passcode) {
  const rawCookie = String(req?.headers?.cookie || '');
  const match = rawCookie.match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE_NAME}=([^;]+)`));
  if (!match?.[1]) return false;
  const parts = match[1].trim().split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigHex] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expectedHex = crypto
    .createHmac('sha256', getAdminSigningKey(passcode))
    .update(`${expStr}.${nonce}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(sigHex, 'hex'), Buffer.from(expectedHex, 'hex'));
  } catch {
    return false;
  }
}
