import React, { useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';

// AI Access & Personal API Key Modal
// Pops up when a user hits their Starter AI credit allowance (or clicks the AI Credits pill).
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
        : 'Cleared personal key — back on your Starter AI credit allowance.'
    );
    setTimeout(() => {
      setSavedMsg('');
      onClose();
    }, 900);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Expand Your StrateGia AI Access">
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
                <Sparkles size={12} /> StrateGia AI Access
              </span>
              <h2 style={{ fontSize: '1.35rem', marginTop: 6 }}>
                Unlock Unlimited AI Sessions
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.5 }}>
                {quotaState?.exhausted
                  ? `You have used all ${quotaState.limit} Starter AI credits for today. Connect your own Google AI Studio key below to keep tailoring, coaching, and matching without limits.`
                  : `Your Starter workspace includes ${quotaState?.limit || 8} included AI actions per day. Connect your own Google AI Studio key below anytime for unlimited personal sessions.`}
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
            3-Step Personal Key Setup (Takes 60 Seconds)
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
              and sign in with your Google account.
            </li>
            <li>Click <strong>"Create API Key"</strong> to generate your personal Gemini Flash key.</li>
            <li>Paste it below — StrateGia saves it <strong>only in your browser</strong> and activates Unlimited Mode immediately.</li>
          </ol>
        </div>

        <form onSubmit={handleSubmit} className="stack" style={{ marginTop: 16, gap: 12 }}>
          <div>
            <label className="label" htmlFor="byok-gemini-input">
              Personal Google AI Studio Gemini API Key (Unlimited Tailoring &amp; Ask Gia)
            </label>
            <input
              id="byok-gemini-input"
              type="password"
              className="input"
              placeholder="Paste your Google AI Studio Gemini API key..."
              value={geminiInput}
              onChange={(e) => setGeminiInput(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="byok-jsearch-input">
              Optional: RapidAPI JSearch Key (Expands Google-for-Jobs Live Search)
            </label>
            <input
              id="byok-jsearch-input"
              type="password"
              className="input"
              placeholder="Optional RapidAPI key (leave blank to use built-in direct ATS + public feeds)"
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
                <KeyRound size={14} /> Save &amp; Activate Unlimited Mode
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

