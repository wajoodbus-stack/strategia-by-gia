import React, { useState, useEffect } from 'react';
import {
  Bot,
  Download,
  FileText,
  Globe,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  COMPLIANCE_FRAMEWORKS,
  THIRD_PARTY_SUBPROCESSORS,
} from '../agents/complianceOrganizationAgent.js';

export default function LegalComplianceModal({
  open,
  initialTab = 'privacy',
  onClose,
  onOpenPrivacyShield,
  onExportData,
  zeroCloudMode = false,
}) {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (open && initialTab) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy, Terms, Subprocessors & AI Transparency"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-card stack" style={{ maxWidth: 740, maxHeight: '88vh', overflowY: 'auto', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <span className="badge badge-green">
              <Scale size={12} /> Trust, Privacy &amp; Compliance Center
            </span>
            <h2 style={{ fontSize: '1.28rem', marginTop: 6 }}>
              Privacy Policy, Subprocessors, AI Transparency &amp; Terms
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-2)', marginTop: 2 }}>
              Plain-English disclosures built for GDPR (Art. 13/14/17/20), CCPA/CPRA, EU AI Act (Art. 50), and DCSA OPSEC best practices.
            </p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close legal and compliance center">
            <X size={15} />
          </button>
        </div>

        {/* Section Tabs */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
          {[
            ['privacy', 'Privacy & Data Rights', ShieldCheck],
            ['subprocessors', `Subprocessors (${THIRD_PARTY_SUBPROCESSORS.length})`, Globe],
            ['ai', 'AI Transparency', Bot],
            ['terms', 'Terms & Benchmarks', FileText],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              className={`btn btn-sm ${tab === key ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setTab(key)}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        {tab === 'privacy' && (
          <div className="stack" style={{ gap: 10, fontSize: '0.83rem', lineHeight: 1.55, color: 'var(--ink)' }}>
            <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
              <strong style={{ color: 'var(--green-text)' }}>Zero Central PII Database · No Sale or Sharing of Personal Information</strong>
              <p style={{ marginTop: 4, color: 'var(--ink-2)' }}>
                StrateGia does <strong>not</strong> operate a central user database, does not run advertising trackers or cookies, and never sells or shares your personal information under CCPA/CPRA. Your resumes, tailored packets, and application tracker stay strictly inside your own browser storage.
              </p>
            </div>

            <div>
              <strong>1. Notice at Collection &amp; Data Minimization (GDPR Art. 5 &amp; 13 / CCPA)</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: 'var(--ink-2)' }}>
                <li><strong>What you enter:</strong> Resume text, work history, skills, optional job descriptions, and notes — parsed locally inside your browser.</li>
                <li><strong>Automatic upload-time minimization:</strong> Street addresses and ZIP codes are reduced to <code>City, State</code> only; accidental SSNs, dates of birth, and passport/ID numbers are stripped before saving; security clearances are isolated into a local-only vault and excluded from civilian exports and cloud AI calls.</li>
                <li><strong>Typography:</strong> All fonts are self-hosted inside StrateGia — zero font requests are sent to external font CDNs.</li>
              </ul>
            </div>

            <div>
              <strong>2. Data Retention &amp; Tab-Only Auto-Wipe</strong>
              <p style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                By default, your workspace remains only in your browser&apos;s isolated local storage until you clear it. Turn on <strong>Tab-Only Auto-Wipe Storage</strong> inside Privacy Shield (automatically enabled when a security clearance is detected) to keep all data, caches, and session telemetry strictly in temporary <code>sessionStorage</code> so closing the tab erases 100% of data from the device.
              </p>
            </div>

            <div>
              <strong>3. Your Rights (Access, Portability &amp; Instant Erasure — GDPR Art. 15/17/20 &amp; CCPA)</strong>
              <p style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                Because StrateGia holds no central database of your records, you exercise your privacy rights directly and instantaneously from your browser: download a complete portable JSON copy of your workspace at any time, or click <strong>Wipe All My Data Now</strong> in Privacy Shield to immediately purge every stored StrateGia key from both <code>localStorage</code> and <code>sessionStorage</code>.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
              {onExportData && (
                <button type="button" className="btn btn-soft btn-sm" onClick={onExportData}>
                  <Download size={13} /> Export Portable Data (.json)
                </button>
              )}
              {onOpenPrivacyShield && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    onClose?.();
                    onOpenPrivacyShield();
                  }}
                >
                  <ShieldCheck size={13} /> Open Privacy Shield &amp; Wipe Controls
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'subprocessors' && (
          <div className="stack" style={{ gap: 10 }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
              Every external service StrateGia may contact, what data it receives, and whether you can disable it completely:
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {THIRD_PARTY_SUBPROCESSORS.map((sp) => (
                <div
                  key={sp.name}
                  style={{
                    padding: '11px 13px',
                    borderRadius: 11,
                    background: 'var(--surface-tint)',
                    border: '1px solid var(--border)',
                    fontSize: '0.8rem',
                    lineHeight: 1.48,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{sp.name}</strong>
                    <span className={`badge ${sp.canDisable ? 'badge-green' : 'badge-gray'}`}>
                      {sp.canDisable ? 'User-Controllable / Opt-Out' : 'Public Static / On-Demand'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--ink-2)', marginTop: 3 }}>
                    <strong>Purpose:</strong> {sp.purpose}
                  </div>
                  <div style={{ color: 'var(--ink-2)', marginTop: 2 }}>
                    <strong>Data Sent:</strong> {sp.dataSent}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'ai' && (
          <div className="stack" style={{ gap: 10, fontSize: '0.83rem', lineHeight: 1.55, color: 'var(--ink)' }}>
            <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-soft)', border: '1px solid var(--border)' }}>
              <strong>EU AI Act Art. 50 Transparency &amp; Human-in-the-Loop Oversight</strong>
              <p style={{ marginTop: 4, color: 'var(--ink-2)' }}>
                StrateGia clearly labels AI-assisted suggestions across resume bullet tailoring, Ask Gia career coaching, job fit explanations, and response drafts. Every AI output is editable by you, fact-locked against your verified Master Profile, and never submitted automatically to any employer without your explicit review and action.
              </p>
            </div>
            <div>
              <strong>Current Mode: {zeroCloudMode ? 'Zero-Cloud Local-Only Mode (0 Bytes to Cloud AI)' : 'Anonymized Cloud AI Assist (With Strict PII Masking)'}</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: 'var(--ink-2)' }}>
                <li><strong>Mandatory Pre-Transmission Redaction:</strong> Before any prompt leaves your browser, your name, email, phone, LinkedIn URL, street address, contextual ZIP code, SSN/DOB, and security clearance terms are replaced with neutral placeholders (<code>[CANDIDATE]</code>, <code>[REDACTED_CONTACT]</code>, <code>[SECURITY_CREDENTIAL]</code>). The server proxy also re-runs PII scrubbing independently.</li>
                <li><strong>Zero-Cloud Opt-Out:</strong> Enable <strong>Zero-Cloud Local-Only Mode</strong> in Privacy Shield to block 100% of Google Gemini API calls and pause automatic outbound job searches.</li>
                <li><strong>Strict No-Fabrication Guardrail:</strong> Tailored resume bullets are deterministically audited against your verified Master Profile to block invented metrics and banned AI clichés.</li>
              </ul>
            </div>
            <div>
              <strong>Mapped Compliance Frameworks:</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18, color: 'var(--ink-2)' }}>
                {COMPLIANCE_FRAMEWORKS.map((fw) => (
                  <li key={fw}>{fw}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === 'terms' && (
          <div className="stack" style={{ gap: 10, fontSize: '0.83rem', lineHeight: 1.55, color: 'var(--ink)' }}>
            <div>
              <strong>1. Career Decision-Support Tool (No Guarantee of Employment)</strong>
              <p style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                StrateGia is a personal career preparation and resume organization tool. You remain solely responsible for verifying the accuracy of every resume, screening answer, and outreach note before submitting it to an employer.
              </p>
            </div>
            <div>
              <strong>2. Employer Benchmark Estimates Disclaimer</strong>
              <p style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                Employer snapshots shown in Step 3 are <strong>editorial benchmark estimates</strong> compiled for quick orientation — they are not live employee reviews, official Glassdoor scores, or verified financial ratings. Unlisted employers are displayed neutrally as <em>Unrated — Verify on Glassdoor</em> with zero ranking penalty. Always review live employee feedback directly on Glassdoor, LinkedIn, or employer career pages before making career decisions.
              </p>
            </div>
            <div>
              <strong>3. Third-Party Job Links &amp; Security Hygiene</strong>
              <p style={{ marginTop: 3, color: 'var(--ink-2)' }}>
                External job listings belong to their respective employers and ATS providers. Never enter classified information, sensitive program codenames, government IDs, or financial credentials into any resume tool. Exported PDFs and Word files have hidden author/creator metadata scrubbed by default.
              </p>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
