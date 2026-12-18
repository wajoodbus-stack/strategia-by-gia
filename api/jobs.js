// Vercel Serverless Backend Route: Verified Direct-Employer ATS Job Discovery
// Scans official Greenhouse, Ashby, and Lever employer ATS APIs server-side,
// strictly enforces posting freshness (default Past 14 Days), and blocks all
// ZipRecruiter / third-party aggregator redirects.
import { fetchDirectAtsJobs } from '../src/atsDirectory.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: true,
      mode: 'vercel-direct-ats',
      providers: ['Greenhouse', 'Ashby', 'Lever', 'SmartRecruiters'],
      antiAggregatorFilter: true,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const domainKey = String(body.domainKey || 'general').slice(0, 32);
    const secondaryDomainKey = body.secondaryDomainKey ? String(body.secondaryDomainKey).slice(0, 32) : null;
    const hasCapture = Boolean(body.hasCapture);
    const titleKeywords = Array.isArray(body.titleKeywords) ? body.titleKeywords.slice(0, 12).map(String) : [];
    const locationTokens = Array.isArray(body.locationTokens) ? body.locationTokens.slice(0, 8).map(String) : [];
    const candidateIsUs = body.candidateIsUs !== false;
    const maxAgeDays = Math.min(60, Math.max(1, Number(body.maxAgeDays) || 30));
    const limit = Math.min(42, Math.max(4, Number(body.limit) || 28));

    const result = await fetchDirectAtsJobs({
      domainKey,
      secondaryDomainKey,
      hasCapture,
      titleKeywords,
      locationTokens,
      candidateIsUs,
      maxAgeDays,
      limit,
      hydrateGreenhouseDescriptions: true,
    });

    return res.status(200).json(result);
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Direct ATS scan failed.' });
  }
}
