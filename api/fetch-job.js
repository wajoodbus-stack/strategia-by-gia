// Vercel Serverless Function: Safe Job Posting URL Fetcher (LinkedIn Guest View + JSON-LD JobPosting)
// Strictly enforces HTTPS-only URLs and blocks private/loopback/link-local hosts (SSRF protection).

function isBlockedHost(hostname = '') {
  const h = String(hostname || '').toLowerCase().trim();
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === '::1' ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.') ||
    h.startsWith('0.')
  ) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function stripHtml(html = '') {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br)\s*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractJsonLdJob(html = '') {
  const matches = [...String(html || '').matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of matches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed) ? parsed : parsed['@graph'] ? parsed['@graph'] : [parsed];
      for (const item of items) {
        if (item && String(item['@type'] || '').toLowerCase() === 'jobposting') {
          const title = String(item.title || '').trim();
          const company = String(item.hiringOrganization?.name || '').trim();
          const desc = stripHtml(item.description || '').slice(0, 4200);
          const locObj = Array.isArray(item.jobLocation) ? item.jobLocation[0] : item.jobLocation;
          const addr = locObj?.address || {};
          const location =
            item.jobLocationType === 'TELECOMMUTE'
              ? 'Remote - US'
              : [addr.addressLocality, addr.addressRegion].filter(Boolean).join(', ') || 'United States';
          if (title && desc.length > 60) {
            return { title, company: company || 'Target Employer', location, description: desc };
          }
        }
      }
    } catch {}
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const rawUrl = String(body.url || '').trim();
    if (!rawUrl || rawUrl.length > 1200) {
      return res.status(400).json({ error: 'Valid https:// job URL is required.' });
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: 'Malformed URL.' });
    }

    if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) {
      return res.status(400).json({ error: 'Only public https:// job URLs are permitted.' });
    }

    let fetchTarget = parsed.toString();
    let sourceLabel = 'Shared Job Link';
    const host = parsed.hostname.toLowerCase();

    // LinkedIn public guest job-posting endpoint (clean HTML without login wall!)
    if (host.includes('linkedin.com')) {
      sourceLabel = 'LinkedIn Job Link';
      const idMatch =
        parsed.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/i) ||
        parsed.searchParams.get('currentJobId')?.match(/^(\d{6,})$/);
      if (idMatch?.[1]) {
        fetchTarget = `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${idMatch[1]}`;
      }
    }

    // SSRF-safe manual redirect loop: validate https: + non-private host on EVERY redirect hop!
    let currentUrl = fetchTarget;
    let upstream = null;
    for (let hop = 0; hop <= 3; hop += 1) {
      const hopParsed = new URL(currentUrl);
      if (hopParsed.protocol !== 'https:' || isBlockedHost(hopParsed.hostname)) {
        return res.status(400).json({ error: 'Blocked unsafe redirect target.' });
      }
      upstream = await fetch(currentUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; StrateGiaJobImporter/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(7000),
      });
      if ([301, 302, 303, 307, 308].includes(upstream.status)) {
        const loc = upstream.headers.get('location');
        if (!loc || hop === 3) {
          return res.status(502).json({ error: 'Too many redirects.' });
        }
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      break;
    }

    if (!upstream || !upstream.ok) {
      return res.status(502).json({ error: `Employer site returned HTTP ${upstream?.status || 502}` });
    }

    const html = (await upstream.text()).slice(0, 300000);
    const ldJob = extractJsonLdJob(html);
    if (ldJob) {
      return res.status(200).json({
        job: {
          ...ldJob,
          salary: (ldJob.description.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i) || ['See posting'])[0],
          applyUrl: parsed.toString(),
          source: sourceLabel,
        },
      });
    }

    // LinkedIn guest markup extraction
    if (host.includes('linkedin.com')) {
      const titleM = html.match(/<h2[^>]*top-card-layout__title[^>]*>([\s\S]*?)<\/h2>/i);
      const compM = html.match(/<a[^>]*topcard__org-name-link[^>]*>([\s\S]*?)<\/a>/i);
      const locM = html.match(/<span[^>]*topcard__flavor--bullet[^>]*>([\s\S]*?)<\/span>/i);
      const descM = html.match(/<div[^>]*show-more-less-html__markup[^>]*>([\s\S]*?)<\/div>/i);
      const desc = stripHtml(descM ? descM[1] : '').slice(0, 4200);
      if (titleM && desc.length > 60) {
        return res.status(200).json({
          job: {
            title: stripHtml(titleM[1]),
            company: stripHtml(compM ? compM[1] : 'Employer'),
            location: stripHtml(locM ? locM[1] : 'United States'),
            salary: (desc.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i) || ['See posting'])[0],
            description: desc,
            applyUrl: parsed.toString(),
            source: 'LinkedIn Job Link',
          },
        });
      }
    }

    // Generic fallback: <title> + clean body text
    const titleTag = stripHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const bodyText = stripHtml(html).slice(0, 4200);
    if (bodyText.length < 180) {
      return res.status(422).json({ error: 'Could not read job description from that page.' });
    }
    return res.status(200).json({
      job: {
        title: titleTag.split(/\s*[|-]\s*/)[0] || 'Imported Role',
        company: titleTag.split(/\s*[|-]\s*/)[1] || parsed.hostname.replace(/^www\./, ''),
        location: 'United States',
        salary: (bodyText.match(/\$[\d,]{5,7}\s*(?:-|to|–)\s*\$[\d,]{5,7}/i) || ['See posting'])[0],
        description: bodyText,
        applyUrl: parsed.toString(),
        source: sourceLabel,
      },
    });
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Failed to read job link.' });
  }
}
