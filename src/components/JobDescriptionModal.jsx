import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { fetchFullAtsJobDescription } from '../atsDirectory.js';
import { sanitizeUrl } from '../urlUtils.js';

const HEADING_RX =
  /^(?:about\s+(?:the\s+)?(?:role|us|company|team|opportunity)|the\s+role|overview|summary|responsibilities|key\s+responsibilities|what\s+you(?:'ll|’ll|\s+will)\s+do|in\s+this\s+role|your\s+impact|qualifications|minimum\s+qualifications|preferred\s+qualifications|requirements|what\s+we(?:'re|’re|\s+are)\s+looking\s+for|what\s+you\s+bring|skills\s*(?:&|and)\s*experience|nice\s+to\s+have|preferred|benefits|compensation|pay\s+range|salary|perks|why\s+join\s+us|equal\s+opportunity)[\s:]*$/i;

function parseDescriptionBlocks(rawText) {
  const clean = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!clean) return [];

  const lines = clean.split('\n');
  const blocks = [];
  let currentBullets = [];

  const flushBullets = () => {
    if (currentBullets.length) {
      blocks.push({ type: 'list', items: currentBullets });
      currentBullets = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushBullets();
      continue;
    }

    if (/^(?:[-•*▪◦‣]|—)\s+/.test(line)) {
      currentBullets.push(line.replace(/^(?:[-•*▪◦‣]|—)\s+/, '').trim());
      continue;
    }

    flushBullets();

    const looksLikeHeading =
      (line.length <= 68 && line.endsWith(':') && !/[.!?]\s/.test(line)) ||
      (line.length <= 56 && HEADING_RX.test(line));

    if (looksLikeHeading) {
      blocks.push({ type: 'heading', text: line.replace(/:+$/, '') });
    } else {
      blocks.push({ type: 'paragraph', text: line });
    }
  }

  flushBullets();
  return blocks;
}

export default function JobDescriptionModal({
  job,
  inQueue = false,
  onClose,
  onToggleQueue,
  onTailor,
  onHydrateJob,
  onCopy,
}) {
  const [loadingFull, setLoadingFull] = useState(false);
  const [copied, setCopied] = useState(false);

  // Close cleanly on Escape
  useEffect(() => {
    if (!job) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  // Hydrate full live description on demand for Greenhouse / SmartRecruiters stub cards
  useEffect(() => {
    let active = true;
    if (!job) return undefined;
    const needsHydration =
      !job.descriptionHydrated &&
      (job.ats === 'Greenhouse' || job.ats === 'SmartRecruiters') &&
      Boolean(job.atsBoardSlug && job.atsJobId);

    if (!needsHydration) {
      setLoadingFull(false);
      return undefined;
    }

    setLoadingFull(true);
    fetchFullAtsJobDescription(job)
      .then((res) => {
        if (active && res?.ok && res.description) {
          onHydrateJob?.(job.id, res.description, res.salary);
        }
      })
      .finally(() => {
        if (active) setLoadingFull(false);
      });

    return () => {
      active = false;
    };
  }, [job?.id]);

  const blocks = useMemo(() => parseDescriptionBlocks(job?.description || ''), [job?.description]);

  if (!job) return null;

  const handleCopyDesc = () => {
    const fullText = [
      `${job.title} — ${job.company}`,
      `${job.location || ''}${job.salary ? ` | ${job.salary}` : ''}`,
      '',
      job.description || '',
    ]
      .filter((x) => x !== undefined)
      .join('\n')
      .trim();
    if (onCopy) {
      onCopy(fullText, 'Full Job Description');
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isStubOnly =
    !loadingFull &&
    String(job.description || '').length < 220 &&
    /Click the direct employer link|Direct employer opening verified/i.test(String(job.description || ''));

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jd-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        id="job-description-modal"
        className="modal-box"
        style={{
          maxWidth: 780,
          width: '96%',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          padding: '22px 24px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className={`badge ${job.score >= 80 ? 'badge-green' : job.score >= 60 ? 'badge-amber' : 'badge-gray'}`}>
                {job.score}% Match
              </span>
              <span className="badge badge-gray">{job.workMode || 'Hybrid'}</span>
              {job.verifiedDirect ? (
                <span className="badge badge-green">✓ Direct ATS ({job.ats || 'Official'})</span>
              ) : (
                <span className="badge badge-gray">{job.source || 'Job Posting'}</span>
              )}
              {job.freshnessLabel && <span className="badge badge-gold">{job.freshnessLabel}</span>}
            </div>
            <h2 id="jd-modal-title" style={{ fontSize: '1.25rem', lineHeight: 1.25 }}>
              {job.title}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4, fontSize: '0.86rem', color: 'var(--ink-2)' }}>
              <strong style={{ color: 'var(--ink)' }}>{job.company}</strong>
              {job.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={12} /> {job.location}
                </span>
              )}
              {job.salary && <span>· {job.salary}</span>}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-label="Close job description"
            onClick={onClose}
            style={{ flexShrink: 0 }}
          >
            <X size={15} /> Close
          </button>
        </div>

        {/* Scrollable Content Region (Skills Alignment + Full Job Description) — guarantees generous reading space on mobile */}
        <div
          id="job-description-modal-body"
          className="stack"
          style={{
            flex: 1,
            minHeight: 220,
            overflowY: 'auto',
            gap: 12,
            paddingRight: 2,
          }}
        >
          {/* Skills quick-scan strip */}
          {((job.matchedSkills || []).length > 0 || (job.missingSkills || []).length > 0) && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--surface-tint)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ fontSize: '0.73rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--ink-muted)', marginBottom: 6 }}>
                How Your Resume Aligns With This Posting
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(job.matchedSkills || []).map((s) => (
                  <span key={`m-${s}`} className="chip chip-match">✓ {s}</span>
                ))}
                {(job.missingSkills || []).map((s) => (
                  <span key={`x-${s}`} className="chip chip-miss">Gap: {s}</span>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              padding: '16px 18px',
              borderRadius: 14,
              background: '#FFFFFF',
              border: '1px solid var(--border)',
              fontSize: '0.88rem',
              lineHeight: 1.62,
              color: 'var(--ink)',
            }}
          >
            {loadingFull ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '24px 0', color: 'var(--ink-2)' }}>
                <Loader2 size={16} className="spin" />
                <span>Loading the full official job description from {job.company}'s career board...</span>
              </div>
            ) : blocks.length > 0 ? (
              <div className="stack" style={{ gap: 10 }}>
                {blocks.map((blk, idx) => {
                  if (blk.type === 'heading') {
                    return (
                      <h3
                        key={idx}
                        style={{
                          fontSize: '0.96rem',
                          fontWeight: 700,
                          color: 'var(--accent)',
                          marginTop: idx === 0 ? 0 : 8,
                          marginBottom: 2,
                        }}
                      >
                        {blk.text}
                      </h3>
                    );
                  }
                  if (blk.type === 'list') {
                    return (
                      <ul key={idx} style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 5 }}>
                        {blk.items.map((item, li) => (
                          <li key={li} style={{ color: 'var(--ink)' }}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <p key={idx} style={{ margin: 0, color: 'var(--ink)' }}>
                      {blk.text}
                    </p>
                  );
                })}

                {isStubOnly && job.applyUrl && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--amber-bg)',
                      border: '1px solid var(--amber-border)',
                      fontSize: '0.8rem',
                      color: 'var(--ink)',
                    }}
                  >
                    This employer's public feed only returned a short summary. Open the official posting link below to read every section directly on {job.company}'s career page.
                  </div>
                )}
              </div>
            ) : (
              <p style={{ color: 'var(--ink-2)', margin: 0 }}>
                Full job description text was not included in the feed for this posting. Use the official posting link below to read it directly on {job.company}'s site.
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            paddingTop: 4,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={handleCopyDesc}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied!' : 'Copy Full JD'}
            </button>
            {job.applyUrl && (
              <a
                href={sanitizeUrl(job.applyUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none' }}
              >
                Open Official Posting <ExternalLink size={12} />
              </a>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onToggleQueue && (
              <button
                type="button"
                className={`btn btn-sm ${inQueue ? 'btn-soft' : 'btn-outline'}`}
                onClick={() => onToggleQueue(job)}
              >
                {inQueue ? '✓ Queued' : '+ Queue'}
              </button>
            )}
            {onTailor && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onTailor(job);
                  onClose?.();
                }}
              >
                <Sparkles size={13} /> Tailor Resume for This Role →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
