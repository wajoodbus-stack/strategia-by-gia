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
  Target,
  Upload,
  Users,
} from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { StrateGiaLogo } from './StrateGiaLogo.jsx';
import { runSiteManagerOperationsDigest } from '../agents/siteManagerAgent.js';
import { runSyntheticUnemployedQaSuite } from '../agents/qaEmpathyAgent.js';
import { runSecurityPrivacyAudit } from '../agents/securityPrivacyAgent.js';
import { runComplianceOrganizationAudit } from '../agents/complianceOrganizationAgent.js';
import { runBrandingSeoAudit, STRATEGIA_MARKETING_PLAN } from '../agents/brandingGrowthAgent.js';
import { saveCustomAvatarAssets } from '../brand/brandSystem.js';

export default function AdminCommandCenter({
  onExitAdmin,
  activePacket,
  activeResume,
  serverProxyActive,
  customAvatarAssets,
  onUpdateCustomAvatarAssets,
  notify,
}) {
  const [authed, setAuthed] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [authErr, setAuthErr] = useState('');

  const [digest, setDigest] = useState(null);
  const [qaReport, setQaReport] = useState(null);
  const [secReport, setSecReport] = useState(null);
  const [complianceReport, setComplianceReport] = useState(null);
  const [brandReport, setBrandReport] = useState(null);
  const [busy, setBusy] = useState('');
  const [previewState, setPreviewState] = useState('idle');

  // Check if an active HttpOnly server admin session cookie already exists
  useEffect(() => {
    let active = true;
    fetch('/api/admin-auth', { method: 'GET', credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.configured && data?.ok) {
          setAuthed(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleAdminUnlock = async (e) => {
    e.preventDefault();
    setAuthErr('');
    const candidate = passInput.trim();
    if (!candidate) return;

    // Strictly server-side constant-time verification via /api/admin-auth (zero client-bundled hashes)
    try {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: candidate }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setAuthErr(data?.error || 'Too many attempts. Please wait 15 minutes.');
        return;
      }
      if (data?.configured) {
        if (res.ok && data.ok) {
          setAuthed(true);
          setPassInput('');
        } else {
          setAuthErr('Invalid passcode.');
        }
        return;
      }
      setAuthErr(
        data?.error ||
          'Founder Command Center requires the Vercel backend (/api/admin-auth) with FOUNDER_ADMIN_PASSCODE configured. Client-side password hashes have been removed for security.'
      );
    } catch {
      setAuthErr(
        'Server authentication endpoint (/api/admin-auth) is unavailable on static hosting. Open /admin on your Vercel deployment to sign in securely.'
      );
    }
  };

  const runFullDigest = async () => {
    setBusy('digest');
    try {
      const res = await runSiteManagerOperationsDigest({ activePacket, activeResume, serverProxyActive });
      setDigest(res);
      setQaReport(res.reports.qa);
      setSecReport(res.reports.security);
      setComplianceReport(res.reports.compliance);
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
      notify?.(`Updated 3D Gia slot "${slotKey}" cleanly!`);
    };
    reader.readAsDataURL(file);
  };

  const handleResetAvatarDefaults = () => {
    saveCustomAvatarAssets({});
    onUpdateCustomAvatarAssets?.({});
    notify?.('Restored built-in 3D Pixar-style Gia sprites (5\'10" full-body + close-up visemes).');
  };

  if (!authed) {
    return (
      <main className="lock-shell" aria-label="Restricted Admin Access">
        <div className="lock-card stack" style={{ gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <StrateGiaLogo compact />
            <button type="button" className="btn btn-outline btn-sm" onClick={onExitAdmin}>
              <ArrowLeft size={13} /> Back to App
            </button>
          </div>
          <div>
            <span className="badge badge-gold">Restricted Access</span>
            <h1 style={{ fontSize: '1.3rem', marginTop: 8 }}>StrateGia Admin</h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 4 }}>
              Authorized personnel only. Enter your passcode to continue.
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

  const plan = brandReport?.marketingPlan || STRATEGIA_MARKETING_PLAN;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <header className="topbar">
        <div className="topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <StrateGiaLogo compact onClick={onExitAdmin} />
            <span className="badge badge-gold">Founder Command Center · 8 Ivy-League Agents</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={runFullDigest}>
              <Activity size={13} /> {busy === 'digest' ? 'Running 8-Agent Digest...' : 'Refresh Site Manager Digest'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                fetch('/api/admin-auth', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
                setAuthed(false);
              }}
            >
              <Lock size={13} /> Lock Portal
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExitAdmin}>
              <ArrowLeft size={13} /> Return to StrateGia
            </button>
          </div>
        </div>
      </header>

      <main className="container stack" style={{ paddingBottom: 48 }}>
        {/* 1. SITE MANAGER EXECUTIVE DIGEST + BRAND REDESIGN HANDOFF */}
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
            <>
              <div className="grid-3">
                <div style={{ padding: 14, borderRadius: 14, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
                  <div className="label">Founder Monthly Cost</div>
                  <strong style={{ fontSize: '1.5rem', color: 'var(--green-text)' }}>$0.00 / mo</strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                    {digest.founderCostStatus.hostingTier} · {digest.founderCostStatus.databaseTier}
                  </div>
                </div>
                <div style={{ padding: 14, borderRadius: 14, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div className="label">AI Session Cooldown &amp; Billing Guard</div>
                  <strong style={{ fontSize: '1.15rem' }}>
                    {digest.founderCostStatus.dailyFreeLimitPerUser} AI Actions / 4h Session
                  </strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                    Live AI calls today: {digest.founderCostStatus.freeCallsToday} · Auto-pauses before billing
                  </div>
                </div>
                <div style={{ padding: 14, borderRadius: 14, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
                  <div className="label">Brand → Software UI Handoff</div>
                  <strong style={{ fontSize: '1.05rem', color: '#845A1A' }}>
                    ✓ {digest.brandToEngineeringHandoff?.status}
                  </strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 4 }}>
                    {digest.brandToEngineeringHandoff?.directive} · Standalone "StrateGia"
                  </div>
                </div>
              </div>

              {digest.brandToEngineeringHandoff && (
                <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--green-text)' }}>
                    Site Manager Verification · Brand Strategist Redesign Applied (100% Functionality Preserved)
                  </div>
                  <ul style={{ margin: '8px 0 0 18px', padding: 0, fontSize: '0.8rem', color: 'var(--ink-2)', lineHeight: 1.55 }}>
                    {digest.brandToEngineeringHandoff.deliveredBySoftwareAgent.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        {/* 2. BRAND STRATEGIST × SITE MANAGER THOROUGH MARKETING PLAN */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-rose">Agent 4 × Agent 1 · Master Brand &amp; Marketing Strategy ({plan.version})</span>
              <h2 style={{ fontSize: '1.28rem', marginTop: 6 }}>
                {plan.brandName} Marketing Plan — "{plan.tagline}"
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.55 }}>
                <strong>Core Mission:</strong> {plan.coreMission}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setBrandReport(runBrandingSeoAudit())}
            >
              <Megaphone size={13} /> Refresh Brand Audit
            </button>
          </div>

          <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--ink)' }}>
              <Target size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Emotional Insight: {plan.emotionalInsight.headline}
            </strong>
            <p style={{ fontSize: '0.81rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.55 }}>
              {plan.emotionalInsight.diagnosis} <strong>Wedge:</strong> {plan.emotionalInsight.strategicWedge}
            </p>
          </div>

          <div className="grid-3">
            {plan.targetAudiences.map((aud, i) => (
              <article key={i} style={{ padding: 14, borderRadius: 14, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                <strong style={{ fontSize: '0.84rem', color: 'var(--accent)' }}>{aud.segment}</strong>
                <p style={{ fontSize: '0.78rem', color: 'var(--ink-2)', marginTop: 5, lineHeight: 1.48 }}>
                  <strong>Pain:</strong> {aud.pain}
                </p>
                <p style={{ fontSize: '0.78rem', color: 'var(--ink)', marginTop: 5, lineHeight: 1.48 }}>
                  <strong>Relief Promise:</strong> {aud.promise}
                </p>
              </article>
            ))}
          </div>

          <div className="grid-2">
            <div style={{ padding: 14, borderRadius: 14, background: '#FFFFFF', border: '1px solid var(--border)' }}>
              <strong style={{ fontSize: '0.88rem' }}>$0-CAC Multi-Channel Growth Engine</strong>
              <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                {plan.growthChannels.map((ch, idx) => (
                  <div key={idx} style={{ fontSize: '0.78rem', color: 'var(--ink-2)', lineHeight: 1.48 }}>
                    <strong style={{ color: 'var(--ink)' }}>{ch.channel}</strong> ({ch.cadence}): {ch.playbook}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#FFFFFF', border: '1px solid var(--border)' }}>
              <strong style={{ fontSize: '0.88rem' }}>30 / 60 / 90-Day Growth KPIs</strong>
              <div className="stack" style={{ gap: 9, marginTop: 8, fontSize: '0.79rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                <div><span className="badge badge-green">Day 30</span><div style={{ marginTop: 4 }}>{plan.kpis.day30}</div></div>
                <div><span className="badge badge-gold">Day 60</span><div style={{ marginTop: 4 }}>{plan.kpis.day60}</div></div>
                <div><span className="badge badge-rose">Day 90</span><div style={{ marginTop: 4 }}>{plan.kpis.day90}</div></div>
              </div>
            </div>
          </div>

          {brandReport && (
            <>
              <div className="grid-2">
                {brandReport.checks.map((c) => (
                  <div key={c.id} style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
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
                  <article key={i} style={{ padding: 14, borderRadius: 14, border: '1px solid var(--border-strong)', background: '#FFFFFF' }}>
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

        {/* 3. QA & EMPATHY AGENT ("90-DAYS-UNEMPLOYED JOB SEEKER" SUITE) */}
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
                <article key={p.id} style={{ padding: 14, borderRadius: 14, border: `1px solid ${p.passed ? 'var(--green-border)' : 'var(--border)'}`, background: p.passed ? '#FAFFFC' : '#FFF' }}>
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

        {/* 4. SECURITY & ZERO-TRUST PRIVACY AGENT */}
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
                <div key={c.id} style={{ padding: '11px 13px', borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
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

        {/* 4B. COMPLIANCE & ORGANIZATION AGENT */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="badge badge-gold">Agent 8 · Compliance &amp; Organization Agent (CCO / Principal IA)</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>GDPR/CCPA/OPSEC Compliance &amp; Structural Organization Audit</h2>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                const r = runComplianceOrganizationAudit({ activeResume, activePacket });
                setComplianceReport(r);
                notify?.(`Compliance & Organization Audit: ${r.passedCount}/${r.totalChecks} checks passed.`);
              }}
            >
              <ShieldCheck size={13} /> Run Compliance &amp; Org Audit
            </button>
          </div>

          {complianceReport && (
            <>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge badge-green">Compliance: {complianceReport.complianceScore}/100</span>
                <span className="badge badge-green">Organization: {complianceReport.organizationScore}/100</span>
                <span className="badge badge-gray">Subprocessors Tracked: {complianceReport.subprocessors?.length || 0}</span>
              </div>
              <div className="grid-2">
                {complianceReport.checks.map((c) => (
                  <div key={c.id} style={{ padding: '11px 13px', borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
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
            </>
          )}
        </section>

        {/* 5. 1-CLICK 3D FULL-BODY / CLOSE-UP GIA & GOOGLE FLOW VIDEO SWAPPER */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="badge badge-gold">3D Avatar Asset Manager (14 Frames + Flow Video Loops)</span>
              <h2 style={{ fontSize: '1.2rem', marginTop: 5 }}>Swap / Upload Custom Google Flow Video or 3D Gia Sprites</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 3 }}>
                Built-in rig runs 5'10" full-body standing gestures when idle and zooms smoothly into close-up phoneme-synced lip movement when talking. Override any frame or Flow video clip below.
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleResetAvatarDefaults}>
              <RotateCcw size={13} /> Restore Built-In 3D Sprites
            </button>
          </div>

          <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 8 }}>
              <GiaCartoonAvatar
                state={previewState}
                isSpeaking={previewState === 'talking'}
                speakingText="Breathe easy, let us build a calm career transition plan together."
                framing="auto"
                size="hero"
                customAssets={customAvatarAssets}
                showBadge
                allowCameraToggle
              />
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
                {['idle', 'thinking', 'talking', 'celebrating'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`btn btn-sm ${previewState === st ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '3px 10px', fontSize: '0.72rem' }}
                    onClick={() => setPreviewState(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2" style={{ flex: '1 1 380px', gap: 8 }}>
              {[
                ['idleVideo', 'Flow Idle Video Loop (.webm/.mp4)', 'video/webm,video/mp4'],
                ['talkingVideo', 'Flow Talking Video Loop (.webm/.mp4)', 'video/webm,video/mp4'],
                ['fullbodyIdle', '5\'10" Full-Body Standing (.png)', 'image/png,image/webp'],
                ['fullbodyWave', '5\'10" Full-Body Wave (.png)', 'image/png,image/webp'],
                ['fullbodyListen', '5\'10" Full-Body Listening (.png)', 'image/png,image/webp'],
                ['fullbodyBlink', '5\'10" Full-Body Blink (.png)', 'image/png,image/webp'],
                ['fullbodyCelebrating', '5\'10" Full-Body Celebrate (.png)', 'image/png,image/webp'],
                ['fullbodyDance1', '5\'10" Full-Body Dance Beat 1 (.png)', 'image/png,image/webp'],
                ['fullbodyDance2', '5\'10" Full-Body Dance Beat 2 (.png)', 'image/png,image/webp'],
                ['idle', 'Close-Up Idle (.png)', 'image/png,image/webp'],
                ['blink', 'Close-Up Blink (.png)', 'image/png,image/webp'],
                ['visemeA', 'Close-Up Lip-Sync "Ah/Eh" (.png)', 'image/png,image/webp'],
                ['visemeO', 'Close-Up Lip-Sync "Oh/Oo" (.png)', 'image/png,image/webp'],
                ['visemeM', 'Close-Up Lip-Sync "M/B/P" (.png)', 'image/png,image/webp'],
                ['thinking', 'Close-Up Thinking (.png)', 'image/png,image/webp'],
                ['celebrating', 'Close-Up Celebrating (.png)', 'image/png,image/webp'],
              ].map(([slot, label, accept]) => (
                <label
                  key={slot}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 11px',
                    borderRadius: 11,
                    border: '1px solid var(--border)',
                    background: customAvatarAssets?.[slot] ? 'var(--green-bg)' : 'var(--surface-tint)',
                    cursor: 'pointer',
                    fontSize: '0.76rem',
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

        {/* Agents 5, 6, 7 Live Registry Summary */}
        <section className="card">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <Sparkles size={15} style={{ color: 'var(--accent)' }} />
            <strong style={{ fontSize: '0.95rem' }}>Active Specialist Agents Embedded Across Steps 1–6</strong>
          </div>
          <div className="grid-3">
            <div style={{ padding: 13, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 5 · Labor Economist &amp; Future-of-Work</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Powers Tab 1 AI Resilience Scores, Tab 2 General + Resume Career Q&amp;A (with strict career-only guardrail), and Tab 3 Job Qualification Pop-In.</p>
            </div>
            <div style={{ padding: 13, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 6 · Truth &amp; Anti-AI Detection Auditor</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Enforces 0 fabricated metrics, 0 em-dashes, 0 bullet semicolons, and 0 banned AI clichés across Tab 4 &amp; Tab 5 outputs.</p>
            </div>
            <div style={{ padding: 13, borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)', fontSize: '0.8rem' }}>
              <strong>Agent 7 · Executive Negotiation &amp; Interview Coach</strong>
              <p style={{ color: 'var(--ink-2)', marginTop: 4 }}>Harvard PON standard roleplay with 3D Gia, 3-month employment gap scripts, and 1-page STAR Interview Cheat Sheets in Tab 6.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
