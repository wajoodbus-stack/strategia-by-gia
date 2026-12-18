import React, { useState } from 'react';
import { Copy, MessageSquare, Send, Sparkles } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { buildEmploymentGapFraming, runMockNegotiationTurn } from '../agents/negotiationCoachAgent.js';

export default function MockNegotiationStudio({
  resume,
  activeJob,
  jobs = [],
  onSelectJob,
  apiKey,
  model,
  uid,
  customAvatarAssets,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  onCopy,
}) {
  const gapScripts = buildEmploymentGapFraming(resume);
  const [mode, setMode] = useState('negotiation'); // 'negotiation' | 'interview' | 'gap'
  const [turns, setTurns] = useState([]);
  const [replyInput, setReplyInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle');

  const startOrContinue = async (userText = '') => {
    if (busy) return;
    if (apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit('Mock Interview / Negotiation Roleplay');
      if (!ok) {
        onTriggerQuotaModal?.();
        return;
      }
    }

    const nextHist = userText.trim()
      ? [...turns, { id: `u-${Date.now()}`, role: 'user', text: userText.trim() }]
      : turns;
    if (userText.trim()) {
      setTurns(nextHist);
      setReplyInput('');
    }
    setBusy(true);
    setGiaState('thinking');

    try {
      const res = await runMockNegotiationTurn({
        mode,
        userMessage: userText.trim(),
        job: activeJob,
        resume,
        history: nextHist,
        apiKey,
        model,
        uid,
      });
      setTurns((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          role: 'gia',
          text: res.interviewerLine,
          coachingTip: res.giaCoachingTip,
          suggestedResponse: res.suggestedResponse,
          engine: res.mode,
        },
      ]);
      setGiaState('talking');
      setTimeout(() => setGiaState('idle'), 3600);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') onTriggerQuotaModal?.();
      setGiaState('idle');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <GiaCartoonAvatar
            state={giaState}
            isSpeaking={giaState === 'talking'}
            speakingText={turns[turns.length - 1]?.text || ''}
            framing="auto"
            size="lg"
            customAssets={customAvatarAssets}
          />
          <div>
            <span className="badge badge-gold">Harvard Program on Negotiation Standard</span>
            <h2 style={{ fontSize: '1.25rem', marginTop: 5 }}>
              Interactive Mock Interview &amp; Salary Negotiation with Gia
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 2 }}>
              Practice tough recruiter pushback, employment gap questions, and salary counter-offers safely before the real call.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {jobs.length > 1 && onSelectJob && (
            <select
              className="select"
              aria-label="Target job for mock practice"
              value={activeJob?.id || jobs[0]?.id || ''}
              onChange={(e) => {
                onSelectJob(e.target.value);
                setTurns([]);
              }}
              style={{ maxWidth: 260, fontSize: '0.8rem', padding: '7px 10px' }}
            >
              {jobs.slice(0, 20).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.company} — {j.title}
                </option>
              ))}
            </select>
          )}
          {[
            ['negotiation', 'Salary Negotiation'],
            ['interview', 'STAR Interview'],
            ['gap', 'Gap Framing'],
          ].map(([mKey, label]) => (
            <button
              key={mKey}
              type="button"
              className={`btn btn-sm ${mode === mKey ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setMode(mKey);
                setTurns([]);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Ready-to-Use Employment Gap & Salary Anchor Scripts */}
      <div className="grid-2">
        <div style={{ padding: '13px 15px', borderRadius: 12, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.84rem' }}>Confident Career Gap Script (Under 20 Seconds)</strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onCopy?.(gapScripts.shortScript, 'Gap Framing Script')}>
              <Copy size={12} /> Copy
            </button>
          </div>
          <p style={{ fontSize: '0.81rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.5 }}>{gapScripts.shortScript}</p>
        </div>
        <div style={{ padding: '13px 15px', borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.84rem' }}>Harvard PON Salary Anchor Script</strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onCopy?.(gapScripts.salaryAnchorScript, 'Salary Anchor Script')}>
              <Copy size={12} /> Copy
            </button>
          </div>
          <p style={{ fontSize: '0.81rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.5 }}>{gapScripts.salaryAnchorScript}</p>
        </div>
      </div>

      {/* Live Roleplay Box */}
      {turns.length === 0 ? (
        <div style={{ padding: 18, borderRadius: 12, border: '1.5px dashed var(--border-strong)', background: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--ink-2)' }}>
            Ready to rehearse <strong>{mode === 'negotiation' ? 'Salary Negotiation' : mode === 'gap' ? 'Career Gap Framing' : 'Behavioral STAR Interview'}</strong>
            {activeJob ? ` for ${activeJob.title} at ${activeJob.company}` : ''}?
          </div>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => startOrContinue('')}>
            <MessageSquare size={14} /> {busy ? 'Starting Roleplay...' : 'Start Live Roleplay with Gia →'}
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {turns.map((t) => (
            <div
              key={t.id}
              style={{
                padding: '13px 15px',
                borderRadius: 12,
                background: t.role === 'user' ? 'var(--accent)' : 'var(--surface-tint)',
                color: t.role === 'user' ? '#FFFFFF' : 'var(--ink)',
                border: t.role === 'user' ? 'none' : '1px solid var(--border)',
              }}
            >
              <div style={{ fontSize: '0.86rem', lineHeight: 1.52 }}>{t.text}</div>
              {t.coachingTip && (
                <div style={{ marginTop: 9, padding: '9px 12px', borderRadius: 9, background: '#FFFFFF', border: '1px solid var(--gold-border)', fontSize: '0.8rem', color: 'var(--ink)' }}>
                  <strong style={{ color: '#8A5D1B' }}>Gia's Coaching Note:</strong> {t.coachingTip}
                </div>
              )}
              {t.suggestedResponse && (
                <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.77rem', color: 'var(--ink-2)' }}>
                    <strong>Example Reply:</strong> "{t.suggestedResponse.slice(0, 140)}..."
                  </span>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => setReplyInput(t.suggestedResponse)}
                  >
                    <Sparkles size={12} /> Load Suggested Reply
                  </button>
                </div>
              )}
            </div>
          ))}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (replyInput.trim()) startOrContinue(replyInput);
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="input"
              placeholder="Type your response to the recruiter / hiring manager..."
              value={replyInput}
              onChange={(e) => setReplyInput(e.target.value)}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !replyInput.trim()}>
              <Send size={14} /> Respond
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
