import React from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';

export default function PrivacyShieldModal({
  open,
  onClose,
  zeroCloudMode,
  onToggleZeroCloud,
  tabOnlyStorage,
  onToggleTabOnlyStorage,
  localClearances = [],
  lastPrivacyReport = null,
  onRemoveClearancePermanently,
  onWipeAllDataNow,
  onExportData,
  onOpenLegal,
}) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Zero-Knowledge Privacy & OPSEC Shield"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-box stack" style={{ maxWidth: 660, maxHeight: '88vh', overflowY: 'auto', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-green">
                <ShieldCheck size={12} /> Zero-Knowledge Privacy &amp; OPSEC Shield
              </span>
              {zeroCloudMode && (
                <span className="badge badge-rose">
                  <WifiOff size={11} /> Zero-Cloud Active · 0 Bytes to Google
                </span>
              )}
            </div>
            <h2 style={{ fontSize: '1.28rem', marginTop: 6 }}>
              Your Clearances, Address &amp; Personal Info Stay Protected
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.5 }}>
              StrateGia has <strong>no server database</strong>. Every resume is parsed locally in your browser, street addresses are reduced to <strong>City, State</strong> only, and personal identifiers &amp; clearances are automatically stripped before any cloud AI call.
            </p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close privacy shield">
            <X size={15} />
          </button>
        </div>

        {/* Upload-Time Automatic Protection Report */}
        {lastPrivacyReport?.triggered && (
          <div
            style={{
              padding: '13px 15px',
              borderRadius: 12,
              background: 'var(--green-bg)',
              border: '1.5px solid var(--green-border)',
              fontSize: '0.82rem',
              lineHeight: 1.55,
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--green-text)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={14} /> Automatic Upload-Time Protection Applied:
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink)' }}>
              {(lastPrivacyReport.summaryLines || []).map((line, i) => (
                <li key={i} style={{ marginBottom: 3 }}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Security Clearance Local-Only Vault Controls */}
        {localClearances.length > 0 && (
          <div
            className="stack"
            style={{
              gap: 10,
              padding: '14px 16px',
              borderRadius: 13,
              background: 'var(--amber-bg)',
              border: '1.5px solid var(--amber-border)',
            }}
          >
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <ShieldAlert size={17} style={{ color: 'var(--amber-text)', flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--amber-text)' }}>
                  Security Clearance Isolated Locally ({localClearances.join(', ')})
                </strong>
                <div style={{ color: 'var(--ink-2)', marginTop: 3 }}>
                  Your clearance is <strong>never sent to Google Gemini</strong> and is <strong>hidden by default</strong> on civilian resumes. For cleared defense/gov roles, you can optionally toggle it on locally right inside Step 5 before downloading your PDF/Word file.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onRemoveClearancePermanently}
              >
                <Trash2 size={13} /> Remove Clearance Completely (Best for Civilian Jobs)
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
                Keep Strictly Local-Only (Toggleable on Step 5)
              </button>
            </div>
          </div>
        )}

        {/* Privacy Controls */}
        <div className="stack" style={{ gap: 10 }}>
          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 12,
              background: '#FFFFFF',
              border: `1.5px solid ${zeroCloudMode ? 'var(--green-border)' : 'var(--border)'}`,
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink)' }}>
                Zero-Cloud Local-Only Mode (0 Bytes Sent to Google)
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.45 }}>
                Blocks <strong>100% of external Gemini AI calls</strong> and pauses automatic outbound job searches. All resume parsing, tailoring, 40-style formatting, live text editing, and PDF/Word exports run completely inside your own browser.
              </div>
            </div>
            <input
              type="checkbox"
              checked={zeroCloudMode}
              onChange={(e) => onToggleZeroCloud?.(e.target.checked)}
              style={{ width: 18, height: 18, flexShrink: 0 }}
            />
          </label>

          <label
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 12,
              background: '#FFFFFF',
              border: `1.5px solid ${tabOnlyStorage ? 'var(--green-border)' : 'var(--border)'}`,
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--ink)' }}>
                Tab-Only Auto-Wipe Storage (Zero Disk Persistence)
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.45 }}>
                Stores your workspace, search caches, and session state strictly in temporary tab memory (<code>sessionStorage</code>) instead of persistent <code>localStorage</code>. Closing this browser tab automatically erases all data from the device.
              </div>
            </div>
            <input
              type="checkbox"
              checked={tabOnlyStorage}
              onChange={(e) => onToggleTabOnlyStorage?.(e.target.checked)}
              style={{ width: 18, height: 18, flexShrink: 0 }}
            />
          </label>

          <div
            style={{
              padding: '11px 14px',
              borderRadius: 12,
              background: 'var(--bg-soft)',
              border: '1px solid var(--border)',
              fontSize: '0.77rem',
              color: 'var(--ink-2)',
              lineHeight: 1.5,
            }}
          >
            <strong>Always-On Protections (Even When Cloud AI Is Enabled):</strong>
            <div style={{ marginTop: 3 }}>
              • Mandatory client + server PII &amp; clearance anonymization (<code>[CANDIDATE]</code>, <code>[REDACTED_CONTACT]</code>, <code>[SECURITY_CREDENTIAL]</code>) before any prompt reaches Google.<br />
              • Street addresses &amp; ZIP codes reduced to <code>City, State</code> only; accidental SSNs/DOBs stripped on upload.<br />
              • Self-hosted local fonts (zero external font CDN IP tracking) &amp; metadata-scrubbed PDF/Word exports.
            </div>
          </div>
        </div>

        {/* Data Portability (GDPR Art. 20), Subprocessors & 1-Click Panic Wipe (GDPR Art. 17) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            paddingTop: 10,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ borderColor: 'var(--red-border)', color: 'var(--red-text)', background: 'var(--red-bg)' }}
              onClick={onWipeAllDataNow}
            >
              <Trash2 size={13} /> Wipe All My Data Now
            </button>
            {onExportData && (
              <button type="button" className="btn btn-soft btn-sm" onClick={onExportData}>
                <Download size={13} /> Export Data (.json)
              </button>
            )}
            {onOpenLegal && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  onClose?.();
                  onOpenLegal('subprocessors');
                }}
              >
                <Globe size={13} /> Subprocessors &amp; Policy
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            <Lock size={13} /> Done
          </button>
        </div>
      </div>
    </div>
  );
}
