import React, { useState } from 'react';
import { Award, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';

// ONE Unified "Gia Resume Score" + ONE Polish Button shared across Step 4 (Tailor) and Step 5 (Final Resumes).
// Replaces the 3 separate conflicting grade cards and 4 overlapping AI polish buttons.
export default function UnifiedGiaScoreCard({
  critique,
  packet,
  variant = 'full', // 'full' (Step 4) | 'compact' (Step 5)
  polishing = false,
  onPolish,
  secondaryAction = null, // { label, onClick }
  templateName = '',
  customAvatarAssets,
}) {
  const [showDetails, setShowDetails] = useState(false);

  if (!critique) return null;

  const hasIssues = (critique.issues || []).length > 0 || critique.tenseErrors > 0 || critique.bannedCount > 0;
  const detailsOpen = showDetails || (variant === 'full' && critique.tenseErrors > 0);
  const badgeClass =
    critique.score >= 90 && critique.tenseErrors === 0
      ? ''
      : critique.score >= 80
        ? 'grade-amber'
        : 'grade-red';

  return (
    <section
      className="card stack"
      aria-label="Unified Gia Resume Score"
      style={{
        padding: variant === 'compact' ? '15px 18px' : undefined,
        background: 'linear-gradient(145deg, #FFFFFF 0%, #FAF6F2 62%, #F8EEF2 100%)',
        borderColor: critique.readyToExport ? 'var(--green-border)' : 'var(--border-strong)',
      }}
    >
      {/* Top Unified Score Header + SINGLE Polish CTA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 13, flex: '1 1 320px', minWidth: 0 }}>
          <GiaCartoonAvatar
            state={polishing ? 'thinking' : critique.score >= 90 ? 'celebrating' : 'idle'}
            framing="closeup"
            size={variant === 'compact' ? 'sm' : 'md'}
            customAssets={customAvatarAssets}
          />
          <div
            className={`grade-badge ${badgeClass}`}
            aria-label={`Gia Resume Score ${critique.grade}, ${critique.score} out of 100`}
          >
            <div className="grade-letter">{critique.grade}</div>
            <div className="grade-score">{critique.score} / 100</div>
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-rose">
                <Award size={11} /> Gia Resume Score
              </span>
              <span className={`badge ${critique.tenseErrors === 0 ? 'badge-green' : 'badge-red'}`}>
                {critique.tenseErrors === 0 ? '✓ Verb Tense Verified' : `${critique.tenseErrors} Tense Fix Needed`}
              </span>
              <span className={`badge ${critique.bannedCount === 0 && critique.emDashCount === 0 ? 'badge-green' : 'badge-red'}`}>
                {critique.bannedCount === 0 && critique.emDashCount === 0 ? '✓ 0 AI Clichés' : 'AI Clichés Found'}
              </span>
              <span className="badge badge-gray">ATS Match: {critique.atsCoveragePct}%</span>
              <span className="badge badge-gold">Est. {critique.pageEstimate.displayPages}</span>
              {templateName && <span className="badge badge-gray">Template: {templateName}</span>}
            </div>

            {variant === 'full' ? (
              <>
                <h2 style={{ fontSize: '1.16rem', marginTop: 6 }}>Gia's Unified Resume Score &amp; Honest Review</h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.52 }}>
                  {critique.openingLine}
                </p>
              </>
            ) : (
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.48 }}>
                <strong>Gia's Final Take:</strong> {critique.realTalk[0]}
              </p>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={polishing}
            onClick={onPolish}
          >
            <Sparkles size={13} />{' '}
            {polishing ? 'Gia Is Polishing...' : 'Let Gia Polish & Upgrade Resume'}
          </button>

          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setShowDetails((v) => !v)}
          >
            {detailsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {detailsOpen ? 'Hide 6-Pillar Rubric' : `6-Pillar Rubric${hasIssues ? ` (${critique.issues.length} note${critique.issues.length === 1 ? '' : 's'})` : ''}`}
          </button>

          {secondaryAction && (
            <button type="button" className="btn btn-outline btn-sm" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>

      {/* Unified Polish Confirmation Strip (only shows after running a polish pass) */}
      {packet?.lastPolishReport && (
        <div
          style={{
            padding: '10px 13px',
            borderRadius: 11,
            background: 'var(--green-bg)',
            border: '1px solid var(--green-border)',
            fontSize: '0.81rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span style={{ color: 'var(--green-text)', fontWeight: 600 }}>
            ✓ Polished ({packet.lastPolishReport.mode}): {packet.lastPolishReport.note}
          </span>
          <span className="badge badge-green">
            {packet.lastPolishReport.beforeGrade} ({packet.lastPolishReport.beforeScore}) → {critique.grade} ({critique.score}/100)
          </span>
        </div>
      )}

      {/* Full Mode: Warm Wins + Honest Real-Talk Upgrades */}
      {variant === 'full' && (
        <div className="grid-2">
          <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
            <strong style={{ fontSize: '0.78rem', color: 'var(--green-text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              What Is Already Working
            </strong>
            <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: '0.81rem', color: 'var(--ink)', lineHeight: 1.5 }}>
              {critique.wins.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
          <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
            <strong style={{ fontSize: '0.78rem', color: '#845A1A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Gia's Honest "Real Talk" Upgrades
            </strong>
            <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: '0.81rem', color: 'var(--ink)', lineHeight: 1.5 }}>
              {critique.realTalk.map((rt, i) => (
                <li key={i}>{rt}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Collapsible 6-Pillar Breakdown & Actionable Findings */}
      {detailsOpen && (
        <div className="stack" style={{ gap: 10, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
          <div className="grid-3">
            {critique.pillars.map((pl) => {
              const pct = Math.round((pl.score / pl.max) * 100);
              const cls = pct >= 85 ? '' : pct >= 65 ? 'warn' : 'bad';
              return (
                <div key={pl.id} className="pillar-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.77rem', fontWeight: 700, color: 'var(--ink)' }}>{pl.label}</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-2)' }}>
                      {pl.score}/{pl.max}
                    </span>
                  </div>
                  <div className="pillar-track">
                    <div className={`pillar-fill ${cls}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {critique.issues.length === 0 ? (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: 'var(--green-bg)',
                border: '1px solid var(--green-border)',
                color: 'var(--green-text)',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              ✓ All 6 quality pillars verified — consistent past/present verb tense, 0 AI clichés, 0 em-dashes, and 0 invented metrics.
            </div>
          ) : (
            <div className="stack" style={{ gap: 7 }}>
              <div className="label" style={{ margin: 0 }}>
                Editorial Notes ({critique.issues.length}) — Click "Let Gia Polish &amp; Upgrade Resume" above to fix automatically
              </div>
              {critique.issues.map((iss) => (
                <div key={iss.id} className="editorial-finding">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 2 }}>
                    <span
                      className={`badge ${
                        iss.severity === 'high' ? 'badge-red' : iss.severity === 'medium' ? 'badge-amber' : 'badge-gray'
                      }`}
                    >
                      {iss.category}
                    </span>
                    <strong style={{ fontSize: '0.78rem', color: 'var(--ink)' }}>{iss.location}</strong>
                  </div>
                  <div style={{ color: 'var(--ink-2)' }}>{iss.message}</div>
                  <div style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.77rem', marginTop: 2 }}>
                    Fix: {iss.suggestion}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
