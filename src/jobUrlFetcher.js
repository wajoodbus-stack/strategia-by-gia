// Direct Job Link & LinkedIn Share Importer for StrateGia
// Supports:
// 1. Official Direct ATS APIs in-browser (Greenhouse, Lever, Ashby, SmartRecruiters)
// 2. Vercel server proxy (/api/fetch-job) with LinkedIn public job-view + JSON-LD JobPosting parsing
// 3. CORS-safe public page reader (r.jina.ai) for LinkedIn & company career pages on static hosting
// 4. Smart URL slug extraction + zero-dead-end manual paste assist when a site is login-walled

import { cleanAtsHtml } from './atsDirectory.js';
import { sanitizeUrl } from './urlUtils.js';
import { isZeroCloudModeActive } from './privacyShield.js';

export function extractFirstUrl(rawText = '') {
  const m = String(rawText || '').match(/https:\/\/[^\s<>"')\]]+/i);
  return m ? m[0].replace(/[.,;!?]+$/, '') : '';
}

export function isBlockedClientJobUrl(rawUrl = '') {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return true;
  }
  if (parsed.protocol !== 'https:') return true;
  if (parsed.username || parsed.password) return true;
  if (parsed.port && parsed.port !== '443') return true;
  const h = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (
    !h ||
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === '::1' ||
    h === '::' ||
    h.startsWith('::ffff:') ||
    /^(?:fc|fd|fe[89ab])/i.test(h) ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.') ||
    h.startsWith('0.') ||
    /^\d+$/.test(h) ||
    /^0x[0-9a-f]+$/i.test(h)
  ) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  const m100 = h.match(/^100\.(\d+)\./);
  if (m100 && Number(m100[1]) >= 64 && Number(m100[1]) <= 127) return true;
  return false;
}

function titleCase(str = '') {
  return String(str || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Parse clues (jobId, role title, company) from LinkedIn or generic career URLs when full fetch is gated
export function extractCluesFromJobUrl(rawUrl = '', sharedText = '') {
  const safeUrl = sanitizeUrl(rawUrl);
  let title = '';
  let company = '';
  let source = 'Shared Job Link';
  let linkedInJobId = '';

  try {
    const u = new URL(safeUrl);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();

    if (host.includes('linkedin.com')) {
      source = 'LinkedIn Job Link';
      const idMatch =
        u.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/i) ||
        u.searchParams.get('currentJobId')?.match(/^(\d{6,})$/);
      if (idMatch) linkedInJobId = idMatch[1];

      const slugMatch = u.pathname.match(/\/jobs\/view\/([a-z0-9-]+?)(?:-\d{6,})?\/?$/i);
      if (slugMatch && !/^\d+$/.test(slugMatch[1])) {
        const slug = slugMatch[1];
        const atIdx = slug.lastIndexOf('-at-');
        if (atIdx > 0) {
          title = titleCase(slug.slice(0, atIdx));
          company = titleCase(slug.slice(atIdx + 4));
        } else {
          title = titleCase(slug);
        }
      }
    } else if (host.includes('indeed.com')) {
      source = 'Indeed Job Link';
    } else if (host.includes('greenhouse.io')) {
      source = 'Greenhouse Direct ATS';
      const m = u.pathname.match(/^\/([^/]+)\/jobs\/(\d+)/i);
      if (m) company = titleCase(m[1]);
    } else if (host.includes('lever.co')) {
      source = 'Lever Direct ATS';
      const m = u.pathname.match(/^\/([^/]+)\/([a-f0-9-]+)/i);
      if (m) company = titleCase(m[1]);
    } else if (host.includes('ashbyhq.com')) {
      source = 'Ashby Direct ATS';
      const m = u.pathname.match(/^\/([^/]+)\/([a-f0-9-]+)/i);
      if (m) company = titleCase(m[1]);
    } else if (host.includes('smartrecruiters.com')) {
      source = 'SmartRecruiters Direct ATS';
      const m = u.pathname.match(/^\/([^/]+)\/([^/]+)/i);
      if (m) company = titleCase(m[1]);
    } else {
      const baseHost = host.split('.')[0];
      if (baseHost && !['jobs', 'careers', 'apply', 'boards', 'workday', 'myworkdayjobs'].includes(baseHost)) {
        company = titleCase(baseHost);
      }
      source = `${company || host} Career Page`;
    }
  } catch {}

  // Also check LinkedIn native share text patterns like: "Check out this job at OpenAI: Proposal Manager https://..."
  const cleanShared = String(sharedText || '').replace(/https?:\/\/\S+/gi, '').trim();
  if (cleanShared) {
    const liShare = cleanShared.match(/job at\s+([^:|\n-]+?)(?:\s*[:|-]\s*(.+))?$/i);
    if (liShare) {
      if (!company && liShare[1]) company = liShare[1].trim();
      if (!title && liShare[2]) title = liShare[2].trim();
    }
  }

  return { safeUrl, title, company, source, linkedInJobId };
}

async function fetchJson(url, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function extractSalaryFromText(text = '') {
  const m = String(text || '').match(/\$[\d,]{5,7}\s*(?:-|to|–|—)\s*\$[\d,]{5,7}/i);
  return m ? m[0] : 'See posting';
}

function parseJinaMarkdownJob(md = '', clues = {}) {
  const raw = String(md || '');
  if (raw.length < 180) return null;
  // Detect obvious login walls / bot gates — never accept junk login pages as a JD!
  if (
    /sign in to linkedin|join linkedin|authwall|verify you are human|captcha|enable javascript and cookies/i.test(
      raw.slice(0, 1400)
    ) &&
    !/responsibilities|qualifications|requirements|about the role|what you['’]ll do|experience/i.test(raw)
  ) {
    return null;
  }

  const titleLine = (raw.match(/^Title:\s*(.+)$/m) || [])[1]?.trim() || '';
  const bodyStart = raw.indexOf('Markdown Content:');
  const bodyRaw = (bodyStart >= 0 ? raw.slice(bodyStart + 'Markdown Content:'.length) : raw)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (bodyRaw.length < 140) return null;

  let title = clues.title || '';
  let company = clues.company || '';
  if (titleLine) {
    // Common LinkedIn / career title formats:
    // "OpenAI hiring Proposal Manager in Washington, DC | LinkedIn"
    const liHiring = titleLine.match(/^(.+?)\s+hiring\s+(.+?)(?:\s+in\s+(.+?))?\s*(?:\||$)/i);
    if (liHiring) {
      company = liHiring[1].trim();
      title = liHiring[2].trim();
    } else {
      const cleaned = titleLine.replace(/\s*\|\s*(LinkedIn|Indeed|Glassdoor|Careers|Jobs).*$/i, '').trim();
      const parts = cleaned.split(/\s+(?:at|-|–|\|)\s+/i);
      if (!title && parts[0]) title = parts[0].trim();
      if (!company && parts[1]) company = parts[1].trim();
    }
  }

  let location = 'United States';
  const locMatch =
    titleLine.match(/\bin\s+([A-Z][a-zA-Z\s]+(?:,\s*[A-Z]{2})?)\s*(?:\||$)/) ||
    bodyRaw.match(/\b(Remote(?:\s*[-–]\s*US)?|Hybrid|Washington,\s*DC|[A-Z][a-z]+,\s*(?:VA|MD|CA|NY|TX|FL|IL|MA|WA|CO|GA|NC))\b/);
  if (locMatch) location = locMatch[1].trim();

  return {
    title: title || 'Imported Role',
    company: company || 'Target Employer',
    location,
    salary: extractSalaryFromText(bodyRaw),
    description: bodyRaw.slice(0, 4200),
    applyUrl: clues.safeUrl,
    source: clues.source || 'Imported Job Link',
    fetchedLive: true,
  };
}

// Main smart job URL importer — tries Direct ATS -> Vercel Server Proxy -> Public Reader -> Clean Fallback
export async function importJobFromUrl(rawInput, { useServerProxy = false } = {}) {
  const urlStr = extractFirstUrl(rawInput);
  if (!urlStr) {
    return {
      ok: false,
      needsManualPaste: true,
      error: 'No valid https:// job link found. Paste a LinkedIn, Indeed, Greenhouse, Lever, Ashby, or company career URL.',
    };
  }

  const clues = extractCluesFromJobUrl(urlStr, rawInput);
  if (!clues.safeUrl) {
    return {
      ok: false,
      needsManualPaste: true,
      error: 'Only public https:// job links are allowed.',
    };
  }

  if (isBlockedClientJobUrl(clues.safeUrl)) {
    return {
      ok: false,
      needsManualPaste: true,
      error: 'Blocked unsafe local or private network URL. Only public https:// employer links are permitted.',
    };
  }

  // Zero-Cloud Local-Only Mode: NEVER send external requests to r.jina.ai or remote servers!
  if (isZeroCloudModeActive()) {
    return {
      ok: false,
      needsManualPaste: true,
      partialJob: {
        title: clues.title || '',
        company: clues.company || '',
        location: '',
        salary: '',
        description: '',
        applyUrl: clues.safeUrl,
        source: clues.source,
      },
      error:
        'Zero-Cloud Local Mode is ON — external link fetching is disabled so 0 bytes leave your browser. Copy-paste the job description below to tailor 100% locally.',
    };
  }

  try {
    const u = new URL(clues.safeUrl);
    const host = u.hostname.toLowerCase();

    // 1A. Greenhouse Direct ATS URL
    const ghMatch =
      (host.includes('greenhouse.io') && u.pathname.match(/^\/([^/]+)\/jobs\/(\d+)/i)) ||
      (u.searchParams.get('gh_jid') && host.includes('greenhouse.io') && [null, u.pathname.split('/')[1], u.searchParams.get('gh_jid')]);
    if (ghMatch && ghMatch[1] && ghMatch[2]) {
      try {
        const data = await fetchJson(
          `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(ghMatch[1])}/jobs/${encodeURIComponent(ghMatch[2])}`
        );
        const desc = cleanAtsHtml(data?.content || '').slice(0, 4200);
        if (data?.title && desc.length > 40) {
          return {
            ok: true,
            job: {
              title: data.title,
              company: data.company_name || titleCase(ghMatch[1]),
              location: data.location?.name || 'United States',
              salary: extractSalaryFromText(desc),
              description: desc,
              applyUrl: clues.safeUrl,
              source: 'Shared Link · Greenhouse ATS',
              verifiedDirect: true,
            },
          };
        }
      } catch {}
    }

    // 1B. Lever Direct ATS URL
    if (host.includes('lever.co')) {
      const lm = u.pathname.match(/^\/([^/]+)\/([a-f0-9-]{8,})/i);
      if (lm) {
        try {
          const data = await fetchJson(
            `https://api.lever.co/v0/postings/${encodeURIComponent(lm[1])}/${encodeURIComponent(lm[2])}`
          );
          const listText = (data?.lists || [])
            .map((l) => `${l.text || ''}\n${cleanAtsHtml(l.content || '')}`)
            .join('\n');
          const desc = `${data?.descriptionPlain || cleanAtsHtml(data?.description || '')}\n${listText}`.trim().slice(0, 4200);
          if (data?.text && desc.length > 40) {
            return {
              ok: true,
              job: {
                title: data.text,
                company: titleCase(lm[1]),
                location: data.categories?.location || 'United States',
                salary: extractSalaryFromText(desc),
                description: desc,
                applyUrl: clues.safeUrl,
                source: 'Shared Link · Lever ATS',
                verifiedDirect: true,
              },
            };
          }
        } catch {}
      }
    }

    // 1C. Ashby Direct ATS URL
    if (host.includes('ashbyhq.com')) {
      const am = u.pathname.match(/^\/([^/]+)\/([a-f0-9-]{8,})/i);
      if (am) {
        try {
          const data = await fetchJson(
            `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(am[1])}`
          );
          const found = (data?.jobs || []).find(
            (j) => String(j.id) === am[2] || String(j.jobUrl || '').includes(am[2])
          );
          if (found) {
            const desc = (found.descriptionPlain || cleanAtsHtml(found.descriptionHtml || '')).slice(0, 4200);
            return {
              ok: true,
              job: {
                title: found.title,
                company: titleCase(am[1]),
                location: found.isRemote ? `${found.location || 'US'} (Remote)` : found.location || 'United States',
                salary: extractSalaryFromText(desc),
                description: desc,
                applyUrl: clues.safeUrl,
                source: 'Shared Link · Ashby ATS',
                verifiedDirect: true,
              },
            };
          }
        } catch {}
      }
    }

    // 1D. SmartRecruiters Direct ATS URL
    if (host.includes('smartrecruiters.com')) {
      const sm = u.pathname.match(/^\/([^/]+)\/([^/?#]+)/i);
      if (sm) {
        try {
          const data = await fetchJson(
            `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(sm[1])}/postings/${encodeURIComponent(sm[2])}`
          );
          const sections = data?.jobAd?.sections || {};
          const rawHtml = [
            sections.companyDescription?.text,
            sections.jobDescription?.text,
            sections.qualifications?.text,
            sections.additionalInformation?.text,
          ]
            .filter(Boolean)
            .join('\n');
          const desc = cleanAtsHtml(rawHtml).slice(0, 4200);
          if (data?.name && desc.length > 40) {
            const loc = [data.location?.city, data.location?.region, data.location?.country].filter(Boolean).join(', ');
            return {
              ok: true,
              job: {
                title: data.name,
                company: data.company?.name || titleCase(sm[1]),
                location: loc || 'United States',
                salary: extractSalaryFromText(desc),
                description: desc,
                applyUrl: clues.safeUrl,
                source: 'Shared Link · SmartRecruiters ATS',
                verifiedDirect: true,
              },
            };
          }
        } catch {}
      }
    }

    // 2. Server Proxy (/api/fetch-job) — handles LinkedIn public job-view + JSON-LD JobPosting
    if (useServerProxy && typeof window !== 'undefined') {
      try {
        const res = await fetch('/api/fetch-job', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: clues.safeUrl }),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.job?.description && data.job.description.length > 60) {
            return { ok: true, job: { ...data.job, applyUrl: clues.safeUrl } };
          }
        }
      } catch {}
    }

    // 3. Public CORS-safe page reader (works on GitHub Pages for LinkedIn & company career pages!)
    try {
      const targetUrl = clues.linkedInJobId
        ? `https://www.linkedin.com/jobs/view/${clues.linkedInJobId}/`
        : clues.safeUrl;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8500);
      try {
        const res = await fetch(`https://r.jina.ai/${targetUrl}`, {
          signal: ctrl.signal,
          headers: { Accept: 'text/plain' },
        });
        if (res.ok) {
          const text = await res.text();
          const parsed = parseJinaMarkdownJob(text, clues);
          if (parsed && parsed.description.length >= 140) {
            return { ok: true, job: parsed };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {}
  } catch {}

  // 4. Zero-Dead-End Graceful Fallback: Pre-fill any extracted title/company/URL & invite 1-tap JD paste!
  return {
    ok: false,
    needsManualPaste: true,
    partialJob: {
      title: clues.title || '',
      company: clues.company || '',
      location: 'United States',
      salary: 'See posting',
      description: '',
      applyUrl: clues.safeUrl,
      source: clues.source,
    },
    error:
      clues.source === 'LinkedIn Job Link'
        ? 'LinkedIn gated direct auto-reading on this link — we kept your exact link & pre-filled what we could. Just copy-paste the job description below and Gia will tailor your entire resume & outreach packet in seconds!'
        : 'This employer page blocked direct auto-reading — we kept your exact link below. Copy-paste the job description text and Gia will tailor everything immediately!',
  };
}
