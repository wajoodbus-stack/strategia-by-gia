import React, { useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';

// Friendly Self-Serve "Unlock Unlimited for $0 — Bring Your Own Free Key" Modal
// Pops up when a user hits their 8/day complimentary limit (or clicks the quota pill),
// keeping founder cost strictly $0 with zero billing or subscriptions.
export default function UnlockUnlimitedModal({
  open,
  onClose,
  quotaState,
  customAvatarAssets,
  onSavePersonalKeys,
}) {
  const [geminiInput, setGeminiInput] = useState(quotaState?.byok?.geminiKey || '');
  const [jsearchInput, setJsearchInput] = useState(quotaState?.byok?.jsearchKey || '');
  const [savedMsg, setSavedMsg] = useState('');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSavePersonalKeys({
      geminiKey: geminiInput.trim(),
      jsearchKey: jsearchInput.trim(),
    });
    setSavedMsg(
      geminiInput.trim()
        ? '✓ Unlimited Personal Key Mode active! Your key stays 100% in your own browser.'
        : 'Cleared personal key — back on 8 free daily credits.'
    );
    setTimeout(() => {
      setSavedMsg('');
      onClose();
    }, 900);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Unlock Unlimited AI Access for $0">
      <div className="modal-panel" style={{ maxWidth: 620 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <GiaCartoonAvatar
              state={quotaState?.unlimited ? 'celebrating' : 'talking'}
              isSpeaking={!quotaState?.unlimited}
              size="md"
              customAssets={customAvatarAssets}
            />
            <div>
              <span className="badge badge-gold">
                <Sparkles size={12} /> $0 Forever · No Subscriptions
              </span>
              <h2 style={{ fontSize: '1.35rem', marginTop: 6 }}>
                Unlock Unlimited AI Access for $0
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.5 }}>
                {quotaState?.exhausted
                  ? `You used all ${quotaState.limit} complimentary daily AI credits! Want unlimited tailoring, Ask Gia coaching, and deep job matching right now for $0?`
                  : `StrateGia gives everyone ${quotaState?.limit || 8} free AI actions every day. Paste your own free Google AI Studio key below anytime to unlock unlimited AI in 60 seconds.`}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            marginTop: 16,
            padding: '14px 16px',
            borderRadius: 14,
            background: 'var(--gold-soft)',
            border: '1px solid #EAD7B7',
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#8A5D1B', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            3-Step Free Setup (60 Seconds · Zero Credit Card Needed)
          </div>
          <ol style={{ margin: '8px 0 0 18px', padding: 0, fontSize: '0.84rem', color: 'var(--ink)', lineHeight: 1.65 }}>
            <li>
              Open{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--accent)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                aistudio.google.com/apikey <ExternalLink size={12} />
              </a>{' '}
              and sign in with any Google account.
            </li>
            <li>Click <strong>"Create API Key"</strong> (Google's free tier gives generous daily Gemini Flash quota at $0).</li>
            <li>Copy and paste it below — StrateGia saves it <strong>only in your browser</strong> and unlocks Unlimited Mode immediately.</li>
          </ol>
        </div>

        <form onSubmit={handleSubmit} className="stack" style={{ marginTop: 16, gap: 12 }}>
          <div>
            <label className="label" htmlFor="byok-gemini-input">
              Your Free Google AI Studio Gemini API Key (Unlimited Tailoring &amp; Ask Gia)
            </label>
            <input
              id="byok-gemini-input"
              type="password"
              className="input"
              placeholder="Paste your free Google AI Studio Gemini key..."
              value={geminiInput}
              onChange={(e) => setGeminiInput(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="byok-jsearch-input">
              Optional: Free RapidAPI JSearch Key (Expands Google-for-Jobs Live Search)
            </label>
            <input
              id="byok-jsearch-input"
              type="password"
              className="input"
              placeholder="Optional RapidAPI key (leave blank to use free direct ATS + public feeds)"
              value={jsearchInput}
              onChange={(e) => setJsearchInput(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.78rem',
              color: 'var(--ink-2)',
            }}
          >
            <ShieldCheck size={15} style={{ color: 'var(--green-text)', flexShrink: 0 }} />
            <span>
              <strong>Zero-Trust Privacy:</strong> Saved exclusively inside your own browser's isolated session storage — never logged on our servers or shared with other users.
            </span>
          </div>

          {savedMsg && (
            <div className="badge badge-green" style={{ padding: '8px 12px', fontSize: '0.82rem' }}>
              {savedMsg}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            {quotaState?.unlimited && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setGeminiInput('');
                  setJsearchInput('');
                  onSavePersonalKeys({ geminiKey: '', jsearchKey: '' });
                }}
              >
                Remove Personal Keys
              </button>
            )}
            <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Maybe Later
              </button>
              <button type="submit" className="btn btn-primary">
                <KeyRound size={14} /> Save &amp; Unlock Unlimited ($0)
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
