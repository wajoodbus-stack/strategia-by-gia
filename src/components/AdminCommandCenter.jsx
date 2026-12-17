import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Lock,
  Megaphone,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { StrateGiaLogo } from './StrateGiaLogo.jsx';
import { runSiteManagerOperationsDigest } from '../agents/siteManagerAgent.js';
import { runSyntheticUnemployedQaSuite } from '../agents/qaEmpathyAgent.js';
import { runSecurityPrivacyAudit } from '../agents/securityPrivacyAgent.js';
import { runBrandingSeoAudit } from '../agents/brandingGrowthAgent.js';
import { saveCustomAvatarAssets } from '../brand/brandSystem.js';

// SHA-256 hashes of founder admin passcodes (zero plaintext passwords in bundle)
const VALID_ADMIN_HASHES = new Set([
  'ccd7acec7bf479b5cf059c37445ca7c0e800927b4ae98ae375a6ba35892deac2',
  'addc145a7776236417fbae40b7db8f2bcda90f8af7dbb31edb6227fc08fdfdd9',
]);

async function sha256Hex(str) {
  const buf = new TextEncoder().encode(String(str || ''));
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const ADMIN_SESSION_KEY = 'strategia_founder_admin_unlocked_v1';

export default function AdminCommandCenter({
  onExitAdmin,
  activePacket,
  activeResume,
  serverProxyActive,
  customAvatarAssets,
  onUpdateCustomAvatarAssets,
  notify,
}) {
  const [authed, setAuthed] = useState(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [passInput, setPassInput] = useState('');
  const [authErr, setAuthErr] = useState('');

  const [digest, setDigest] = useState(null);
  const [qaReport, setQaReport] = useState(null);
  const [secReport, setSecReport] = useState(null);
  const [brandReport, setBrandReport] = useState(null);
  const [busy, setBusy] = useState('');
  const [previewState, setPreviewState] = useState('idle');

  const handleAdminUnlock = async (e) => {
    e.preventDefault();
    setAuthErr('');
    const hex = await sha256Hex(passInput.trim());
    if (VALID_ADMIN_HASHES.has(hex)) {
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      } catch {}
      setAuthed(true);
      setPassInput('');
    } else {
      setAuthErr('Invalid Founder Command Center passcode.');
    }
  };

  const runFullDigest = async () => {
    setBusy('digest');
    try {
      const res = await runSiteManagerOperationsDigest({ activePacket, activeResume, serverProxyActive });
      setDigest(res);
      setQaReport(res.reports.qa);
      setSecReport(res.reports.security);
      setBrandReport(res.reports.branding);
      notify?.(`Site Manager Digest complete: ${res.status} (${res.overallHealth}/100).`);
    } finally {
      setBusy('');
    }
  };

  useEffect(() => {
    if (authed && !digest) {
      runFullDigest();
    }
  }, [authed]);

  const handleAvatarFileSwap = (slotKey, file) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      notify?.('Asset file is too large (max 4 MB per frame/clip for local storage).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next = { ...(customAvatarAssets || {}), [slotKey]: String(reader.result || '') };
      saveCustomAvatarAssets(next);
      onUpdateCustomAvatarAssets?.(next);
      notify?.(`Updated Cartoon Gia slot "${slotKey}" cleanly!`);
    };
    reader.readAsDataURL(file);
  };

  const handleResetAvatarDefaults = () => {
    saveCustomAvatarAssets({});
    onUpdateCustomAvatarAssets?.({});
    notify?.('Restored built-in Nano Banana 3 Cartoon Gia sprite frames.');
  };

  if (!authed) {
    return (
      <main className="lock-shell" aria-label="Founder Command Center Access">
        <div className="lock-card stack" style={{ gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <StrateGiaLogo compact />
            <button type="button" className="btn btn-outline btn-sm" onClick={onExitAdmin}>
              <ArrowLeft size={13} /> Back to App
            </button>
          </div>
          <div>
            <span className="badge badge-gold">Private Founder Portal · /admin</span>
            <h1 style={{ fontSize: '1.35rem', marginTop: 8 }}>Founder Command Center</h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 4 }}>
              Enter Gia's Founder Passcode to inspect the 7 Ivy-League Agents, run daily synthetic user QA, verify cross-tenant security, and manage Cartoon Gia's video/sprite frames.
            </p>
          </div>
          <form onSubmit={handleAdminUnlock} className="stack" style={{ gap: 10 }}>
            <input
              type="password"
              className="input"
              placeholder="Founder Passcode"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              autoFocus
            />
            {authErr && <div className="badge badge-amber">{authErr}</div>}
            <button type="submit" className="btn btn-primary" style={{ justifyContent: 'center' }}>
              <Lock size={14} /> Enter Founder Command Center
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header className="topbar">
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <StrateGiaLogo compact onClick={onExitAdmin} />
            <span className="badge badge-gold">Founder Command Center · 7 Ivy-League Agents</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={runFullDigest}>
              <Activity size={13} /> {busy === 'digest' ? 'Running 7-Agent Digest...' : 'Refresh Site Manager Digest'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExitAdmin}>
              <ArrowLeft size={13} /> Return to StrateGia
            </button>
          </div>
        </div>
      </header>

      <main className="container stack" style={{ paddingBottom: 48 }}>
        {/* 1. SITE MANAGER EXECUTIVE DIGEST + $0 FOUNDER COST GUARDRAILS */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="badge badge-rose">Agent 1 · Site Manager (Harvard MBA / Systems Engineering)</span>
              <h1 style={{ fontSize: '1.5rem', marginTop: 6 }}>Executive Daily Site Health &amp; $0 Operations Digest</h1>
              <p style={{ fontSize: '0.85rem', color: 'var(--ink-2)', marginTop: 4 }}>
                {digest?.executiveSummary || 'Compiling live telemetry across all 7 specialist agents...'}
              </p>
            </div>
            {digest && (
              <span className={`badge ${digest.status === 'HEALTHY' ? 'badge-green' : 'badge-amber'}`} style={{ fontSize: '0.88rem', padding: '7px 14px' }}>
                {digest.status} · {digest.overallHealth}/100
              </span>
            )}
          </div>

          {digest && (
            <div className="grid-3">
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
                <div className="label">Founder Monthly Cost</div>
                <strong style={{ fontSize: '1.5rem', color: 'var(--green-text)' }}>$0.00 / mo</strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                  {digest.founderCostStatus.hostingTier} · {digest.founderCostStatus.databaseTier}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                <div className="label">Daily Quota &amp; Overflow Protection</div>
                <strong style={{ fontSize: '1.15rem' }}>
                  {digest.founderCostStatus.dailyFreeLimitPerUser} Free AI Credits / User / 24h
                </strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                  Free calls today: {digest.founderCostStatus.freeCallsToday} · BYOK ($0): {digest.founderCostStatus.byokCallsToday}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
                <div className="label">Inter-Agent Schema Validation</div>
                <strong style={{ fontSize: '1.15rem', color: '#8A5D1B' }}>
                  {digest.allSchemasValid ? '✓ All Schemas Valid' : 'Schema Warning'}
                </strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                  7 Ivy-League Agents active · Overflow auto-routes to BYOK ($0)
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. QA & EMPATHY AGENT ("90-DAYS-UNEMPLOYED JOB SEEKER" SUITE) */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-rose">Agent 2 · QA &amp; Empathy Agent (MIT QA &amp; UX Standard)</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>Daily Synthetic "90-Days-Unemployed" Audit Suite ($0)</h2>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy === 'qa'}
              onClick={async () => {
                setBusy('qa');
                const r = await runSyntheticUnemployedQaSuite();
                setQaReport(r);
                setBusy('');
                notify?.(`Synthetic User QA complete: ${r.passedChecks}/${r.totalChecks} assertions passed.`);
              }}
            >
              <Play size={13} /> {busy === 'qa' ? 'Running 3 Personas...' : 'Run Daily Synthetic User QA'}
            </button>
          </div>

          {qaReport && (
            <div className="grid-3">
              {qaReport.personaReports.map((p) => (
                <article key={p.id} style={{ padding: 14, borderRadius: 12, border: `1px solid ${p.passed ? 'var(--green-border)' : 'var(--border)'}`, background: p.passed ? '#FAFFFC' : '#FFF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <strong style={{ fontSize: '0.9rem' }}><Users size={13} style={{ verticalAlign: 'middle' }} /> {p.name}</strong>
                    <span className={`badge ${p.passed ? 'badge-green' : 'badge-amber'}`}>
                      {p.passed ? `✓ ${p.passedChecks}/${p.totalChecks}` : 'Review'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                    Unemployed {p.unemployedDays} days · Field: <strong>{p.detectedField}</strong>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.45 }}>
                    • Facts parsed: <strong>{p.extractedFacts}</strong> · Top Match: <strong>{p.topMatchScore}%</strong><br />
                    • 5-Yr AI Resilience: <strong>{p.aiResilienceScore}/100</strong> · Craft Grade: <strong>{p.editorialGrade}</strong><br />
                    • Zero AI Trace &amp; Truth-Locked: <strong>{p.checks.zeroAiTraceAndTruthLocked ? 'PASS' : 'FAIL'}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 3. SECURITY & ZERO-TRUST PRIVACY AGENT */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-green">Agent 3 · Security &amp; Zero-Trust Privacy Agent (AppSec)</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>Cross-Tenant Isolation &amp; Privacy Verification</h2>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={busy === 'sec'}
              onClick={async () => {
                setBusy('sec');
                const r = await runSecurityPrivacyAudit();
                setSecReport(r);
                setBusy('');
                notify?.(`Security Audit: ${r.passedCount}/${r.totalChecks} checks passed.`);
              }}
            >
              <ShieldCheck size={13} /> Run Security &amp; Isolation Audit
            </button>
          </div>

          {secReport && (
            <div className="grid-2">
              {secReport.checks.map((c) => (
                <div key={c.id} style={{ padding: '11px 13px', borderRadius: 11, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.84rem' }}>{c.id} · {c.name}</strong>
                    <span className={`badge ${c.passed ? 'badge-green' : 'badge-amber'}`}>
                      {c.passed ? '✓ PASS' : 'FLAG'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 4 }}>{c.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. 1-CLICK CUSTOM GOOGLE FLOW VIDEO / NANO BANANA FRAME SWAPPER */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="badge badge-gold">Avatar Asset Manager</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>Swap / Upload Custom Google Flow Video or Cartoon Gia Frames</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 3 }}>
                Upload optional Google Flow looping <code>.webm</code>/<code>.mp4</code> clips or custom transparent PNG expression frames to override the live Cartoon Gia rig immediately.
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleResetAvatarDefaults}>
              <RotateCcw size={13} /> Restore Built-In Sprites
            </button>
          </div>

          <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 8 }}>
              <GiaCartoonAvatar
                state={previewState}
                isSpeaking={previewState === 'talking'}
                size="lg"
                customAssets={customAvatarAssets}
                showBadge
              />
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                {['idle', 'thinking', 'talking', 'celebrating'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${previewState === st ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                    onClick={() => setPreviewState(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2" style={{ flex: '1 1 360px', gap: 10 }}>
              {[
                ['idleVideo', 'Flow Idle Video Loop (.webm/.mp4)', 'video/webm,video/mp4'],
                ['talkingVideo', 'Flow Talking Video Loop (.webm/.mp4)', 'video/webm,video/mp4'],
                ['idle', 'Idle Frame (.png)', 'image/png,image/webp'],
                ['blink', 'Blink Frame (.png)', 'image/png,image/webp'],
                ['talking1', 'Talking Frame 1 (.png)', 'image/png,image/webp'],
                ['talking2', 'Talking Frame 2 (.png)', 'image/png,image/webp'],
                ['thinking', 'Thinking Frame (.png)', 'image/png,image/webp'],
                ['celebrating', 'Celebrating Frame (.png)', 'image/png,image/webp'],
              ].map(([slot, label, accept]) => (
                <label
                  key={slot}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: customAvatarAssets?.[slot] ? 'var(--green-bg)' : 'var(--surface-tint)',
                    cursor: 'pointer',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  <span>
                    {customAvatarAssets?.[slot] ? '✓ ' : ''}{label}
                  </span>
                  <span className="badge badge-rose"><Upload size={11} /> Swap</span>
                  <input
                    type="file"
                    accept={accept}
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) handleAvatarFileSwap(slot, f);
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* 5. BRANDING & GROWTH MARKETING STUDIO */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-rose">Agent 4 · Branding &amp; Growth Marketing (Wharton / Parsons)</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>Brand Compliance, SEO &amp; Ready-to-Post Launch Campaigns</h2>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setBrandReport(runBrandingSeoAudit())}
            >
              <Megaphone size={13} /> Refresh Brand Audit
            </button>
          </div>

          {brandReport && (
            <>
              <div className="grid-2">
                {brandReport.checks.map((c) => (
                  <div key={c.id} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong style={{ fontSize: '0.82rem' }}>{c.name}</strong>
                      <span className={`badge ${c.passed ? 'badge-green' : 'badge-amber'}`}>
                        {c.passed ? <CheckCircle2 size={11} /> : null} {c.passed ? 'PASS' : 'CHECK'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 3 }}>{c.detail}</div>
                  </div>
                ))}
              </div>

              <div className="grid-3">
                {brandReport.campaigns.map((camp, i) => (
                  <article key={i} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border-strong)', background: '#FFFFFF' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="badge badge-gold">{camp.channel}</span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          navigator.clipboard?.writeText(`${camp.hook}\n\n${camp.body}`);
                          notify?.(`Copied ${camp.channel} copy!`);
                        }}
                      >
                        <Copy size={11} /> Copy
                      </button>
                    </div>
                    <strong style={{ display: 'block', fontSize: '0.85rem', marginTop: 8 }}>{camp.hook}</strong>
                    <p style={{ fontSize: '0.77rem', color: 'var(--ink-2)', marginTop: 6, whiteSpace: 'pre-line', lineHeight: 1.48 }}>
                      {camp.body}
                    </p>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Agents 5, 6, 7 Live Registry Summary */}
        <section className="card">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <Sparkles size={15} style={{ color: 'var(--accent)' }} />
            <strong style={{ fontSize: '0.95rem' }}>Active Specialist Agents Embedded Across Tabs 1–6</strong>
          </div>
          <div className="grid-3">
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 5 · Labor Economist &amp; Future-of-Work</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Powers Tab 1 5-Yr AI Resilience Scores, Resume Leverage Audit, Tab 2 Ask Gia Studio (with Google Search Grounding), and Tab 3 Job Qualification Pop-In.</p>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 6 · Truth &amp; Anti-AI Detection Auditor</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Enforces 0 fabricated metrics, 0 em-dashes, 0 bullet semicolons, and 0 banned AI clichés across Tab 4 &amp; Tab 5 outputs.</p>
            </div>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 7 · Executive Negotiation &amp; Interview Coach</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Harvard PON standard roleplay, 3-month employment gap scripts, and 1-page STAR Interview Cheat Sheets in Tab 6.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
