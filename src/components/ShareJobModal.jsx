import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Globe, Link2, Loader2, Sparkles, X } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { extractFirstUrl, importJobFromUrl } from '../jobUrlFetcher.js';

export default function ShareJobModal({
  open,
  onClose,
  initialLink = '',
  serverProxyActive = false,
  customAvatarAssets,
  onImportAndTailor,
}) {
  const [rawLink, setRawLink] = useState(initialLink || '');
  const [fetching, setFetching] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusTone, setStatusTone] = useState('info'); // 'info' | 'success' | 'warn'
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [salary, setSalary] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [source, setSource] = useState('Shared Job Link');
  const [description, setDescription] = useState('');

  const runFetch = async (inputStr) => {
    const clean = String(inputStr || '').trim();
    if (!clean) return;
    setFetching(true);
    setStatusMsg('Reading job details from link...');
    setStatusTone('info');
    try {
      const res = await importJobFromUrl(clean, { useServerProxy: serverProxyActive });
      if (res.ok && res.job) {
        setTitle(res.job.title || '');
        setCompany(res.job.company || '');
        setLocation(res.job.location && res.job.location !== 'United States' ? res.job.location : '');
        setSalary(res.job.salary && res.job.salary !== 'See posting' ? res.job.salary : '');
        setApplyUrl(res.job.applyUrl || extractFirstUrl(clean));
        setSource(res.job.source || 'Shared Job Link');
        setDescription(res.job.description || '');
        setStatusTone('success');
        setStatusMsg(
          `✓ Loaded "${res.job.title}" at ${res.job.company} (${res.job.description.split(/\s+/).length} words)! Review below and click Tailor Everything.`
        );
      } else {
        const p = res.partialJob || {};
        if (p.title) setTitle(p.title);
        if (p.company) setCompany(p.company);
        if (p.location && p.location !== 'United States') setLocation(p.location);
        if (p.applyUrl) setApplyUrl(p.applyUrl);
        if (p.source) setSource(p.source);
        setStatusTone('warn');
        setStatusMsg(
          res.error ||
            'Could not auto-read the full page (common on login-gated links). Paste the job description below and click Tailor Everything!'
        );
      }
    } finally {
      setFetching(false);
    }
  };

  // Auto-fetch if opened from a mobile Share Sheet or deep link (?jobUrl=...)
  useEffect(() => {
    if (open && initialLink) {
      setRawLink(initialLink);
      runFetch(initialLink);
    }
  }, [open, initialLink]);

  if (!open) return null;

  const canSubmit = Boolean((title.trim() || company.trim()) && description.trim().length >= 30);

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onImportAndTailor({
      title: title.trim() || 'Target Role',
      company: company.trim() || 'Target Company',
      location: location.trim() || 'United States',
      salary: salary.trim() || 'See posting',
      applyUrl: applyUrl || extractFirstUrl(rawLink) || 'https://www.linkedin.com/jobs/',
      source: source || 'Shared Job Link',
      description: description.trim(),
    });
    // Reset cleanly for next share
    setRawLink('');
    setTitle('');
    setCompany('');
    setLocation('');
    setSalary('');
    setApplyUrl('');
    setDescription('');
    setStatusMsg('');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tailor From Any Job Link"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-panel stack" style={{ maxWidth: 680, maxHeight: '88vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ display: 'flex', gap: 13, alignItems: 'center' }}>
            <GiaCartoonAvatar
              state={fetching ? 'thinking' : statusTone === 'success' ? 'celebrating' : 'idle'}
              framing="closeup"
              size="sm"
              customAssets={customAvatarAssets}
            />
            <div>
              <span className="badge badge-rose">
                <Link2 size={11} /> LinkedIn · Indeed · Greenhouse · Lever · Ashby · Any Career Site
              </span>
              <h2 style={{ fontSize: '1.28rem', marginTop: 5 }}>
                Share or Paste Any Job Link to Tailor Everything
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.48 }}>
                Paste a link from LinkedIn or any job site. Gia reads the posting, scores your match, and builds your tailored resume, 40-style PDF &amp; Word exports, Warm Door note, screening answers, and interview prep in one click.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        {/* Step A: Paste Job URL or LinkedIn Share Text */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 320px' }}
            placeholder="Paste LinkedIn, Indeed, Greenhouse, Lever, Ashby, or company job URL..."
            value={rawLink}
            onChange={(e) => setRawLink(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData?.getData('text') || '';
              if (extractFirstUrl(pasted)) {
                setTimeout(() => runFetch(pasted), 60);
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={fetching || !rawLink.trim()}
            onClick={() => runFetch(rawLink)}
          >
            {fetching ? <Loader2 size={14} className="spin" /> : <Globe size={14} />}
            {fetching ? 'Reading Link...' : 'Read Job Link'}
          </button>
        </div>

        {statusMsg && (
          <div
            style={{
              padding: '10px 13px',
              borderRadius: 12,
              fontSize: '0.81rem',
              lineHeight: 1.5,
              background:
                statusTone === 'success'
                  ? 'var(--green-bg)'
                  : statusTone === 'warn'
                    ? 'var(--amber-bg)'
                    : 'var(--surface-tint)',
              border: `1px solid ${
                statusTone === 'success'
                  ? 'var(--green-border)'
                  : statusTone === 'warn'
                    ? 'var(--amber-border)'
                    : 'var(--border)'
              }`,
              color:
                statusTone === 'success'
                  ? 'var(--green-text)'
                  : statusTone === 'warn'
                    ? 'var(--amber-text)'
                    : 'var(--ink-2)',
              fontWeight: 600,
            }}
          >
            {statusMsg}
          </div>
        )}

        {/* Step B: Review / Edit or Paste Description if Site Blocked Direct Read */}
        <form onSubmit={handleConfirm} className="stack" style={{ gap: 11 }}>
          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label className="label" htmlFor="share-job-title">Job Title</label>
              <input
                id="share-job-title"
                className="input"
                placeholder="e.g., Senior Proposal Manager"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="share-job-company">Company</label>
              <input
                id="share-job-company"
                className="input"
                placeholder="e.g., OpenAI, Deloitte, Stripe"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label className="label" htmlFor="share-job-location">Location</label>
              <input
                id="share-job-location"
                className="input"
                placeholder="e.g., Remote - US or Washington, DC"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="share-job-salary">Salary Band (Optional)</label>
              <input
                id="share-job-salary"
                className="input"
                placeholder="e.g., $125,000 - $155,000"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="share-job-desc">
              Job Description {description.trim().length >= 30 ? `(✓ ${description.trim().split(/\s+/).length} words ready)` : '(auto-filled from link, or paste here)'}
            </label>
            <textarea
              id="share-job-desc"
              className="textarea"
              rows={6}
              placeholder="Auto-fills when you paste a job link above — or if LinkedIn requires sign-in, copy-paste the posting text here..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.76rem',
              color: 'var(--ink-2)',
              flexWrap: 'wrap',
            }}
          >
            <CheckCircle2 size={13} style={{ color: 'var(--green-text)' }} />
            <span>
              Tip: Direct ATS links (Greenhouse, Lever, Ashby, SmartRecruiters) read straight from the employer. Other URLs use a public page reader on static hosting, or paste job text below for 100% local processing.
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={!canSubmit || fetching}>
              <Sparkles size={14} /> Tailor Resume, Outreach &amp; Prep <ArrowRight size={14} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
