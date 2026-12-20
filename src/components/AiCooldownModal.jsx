import React from 'react';
import { CheckCircle2, Clock, Sparkles, X } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';

// Claude / ChatGPT-style AI Session Cooldown Modal
// Automatically pauses live AI calls whenever the session limit or free-tier safety cap
// is reached, showing a clear countdown until the next session opens.
export default function AiCooldownModal({
  open,
  onClose,
  quotaState,
  customAvatarAssets,
}) {
  if (!open) return null;

  const isPaused = Boolean(quotaState?.exhausted);
  const isGlobalCap = quotaState?.pauseReason === 'capacity';
  const resetIn = quotaState?.resetInLabel || 'a couple hours';
  const resetClock = quotaState?.resetClockLabel || '';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isPaused ? 'AI Session Limit Reached' : 'AI Session Status'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 540 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <GiaCartoonAvatar
              state={isPaused ? 'idle' : 'celebrating'}
              framing="closeup"
              size="md"
              customAssets={customAvatarAssets}
            />
            <div>
              <span className={`badge ${isPaused ? 'badge-amber' : 'badge-green'}`}>
                {isPaused ? <Clock size={12} /> : <Sparkles size={12} />}
                {isPaused ? 'AI Session Recharging' : 'AI Session Active'}
              </span>
              <h2 style={{ fontSize: '1.3rem', marginTop: 6 }}>
                {isPaused
                  ? isGlobalCap
                    ? 'Gia Needs a Short Breather Before the Next Session'
                    : "You've Reached Your Current AI Session Limit"
                  : `${quotaState?.remaining ?? 8} of ${quotaState?.limit ?? 8} AI Actions Left in This Session`}
              </h2>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        {isPaused ? (
          <div
            style={{
              marginTop: 16,
              padding: '15px 17px',
              borderRadius: 14,
              background: 'var(--amber-bg)',
              border: '1px solid var(--amber-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.94rem', color: 'var(--amber-text)' }}>
              <Clock size={16} />
              <span>
                Next AI session opens in {resetIn}
                {resetClock ? ` (around ${resetClock})` : ''}
              </span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)', marginTop: 7, lineHeight: 1.55 }}>
              {isGlobalCap
                ? 'Live AI is paused right now so StrateGia stays safely within its session capacity. Everything automatically unlocks as soon as the countdown finishes.'
                : `You used all ${quotaState?.limit || 8} live AI actions in this 4-hour window. Just like Claude and ChatGPT, live AI pauses briefly and automatically resets for your next session.`}
            </p>
          </div>
        ) : (
          <div
            style={{
              marginTop: 16,
              padding: '14px 16px',
              borderRadius: 14,
              background: 'var(--green-bg)',
              border: '1px solid var(--green-border)',
              fontSize: '0.84rem',
              color: 'var(--ink)',
              lineHeight: 1.55,
            }}
          >
            Each 4-hour session includes <strong>{quotaState?.limit || 8} live AI actions</strong> (AI resume polishing, Ask Gia deep coaching, and batched AI job matching). If you hit the cap, live AI simply pauses until your next session window opens—never any surprise charges.
          </div>
        )}

        <div
          style={{
            marginTop: 14,
            padding: '13px 15px',
            borderRadius: 14,
            background: 'var(--surface-tint)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)', marginBottom: 6 }}>
            Always Available — Even While AI Recharges
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem', color: 'var(--ink-2)', lineHeight: 1.65 }}>
            <li>
              <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--green-text)', marginRight: 5 }} />
              Edit your Master Profile &amp; add new jobs or skills
            </li>
            <li>
              <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--green-text)', marginRight: 5 }} />
              Browse live matched jobs &amp; employer quality ratings
            </li>
            <li>
              <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--green-text)', marginRight: 5 }} />
              Switch across all 40 ATS templates, trim to 1 page &amp; export clean PDF / Word (.docx)
            </li>
            <li>
              <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--green-text)', marginRight: 5 }} />
              Approve, fast-fill apply &amp; track applications
            </li>
          </ul>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {isPaused ? 'Got It — Keep Working' : 'Back to Workspace'}
          </button>
        </div>
      </div>
    </div>
  );
}
