import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, MessageSquare, Plus, Send, ShieldAlert, Sparkles } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { coachAndTailorResponse, draftCustomQuestionAnswer } from '../agents/responseCoachAgent.js';

export default function ResponseCoachStudio({
  resume,
  activeJob,
  activePacket,
  jobs = [],
  onSelectJob,
  onUpdatePacketResponse,
  onAddCustomQuestion,
  apiKey,
  model,
  uid,
  customAvatarAssets,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  onCopy,
  notify,
  compact = false,
}) {
  const [selectedTarget, setSelectedTarget] = useState('warmDoor'); // 'warmDoor' | screening question id
  const [ideaInput, setIdeaInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [appliedWhich, setAppliedWhich] = useState('');
  const [customQOpen, setCustomQOpen] = useState(false);
  const [customQText, setCustomQText] = useState('');

  const targetOptions = useMemo(() => {
    const opts = [{ id: 'warmDoor', label: 'Warm Door Note (Hiring Manager / Team Outreach)' }];
    (activePacket?.screeningAnswers || []).forEach((q, idx) => {
      opts.push({
        id: q.id || `q-${idx}`,
        label: `Screening Q${idx + 1}: ${q.question}`,
      });
    });
    return opts;
  }, [activePacket]);

  const activeOption = targetOptions.find((o) => o.id === selectedTarget) || targetOptions[0];

  const currentDraftText = useMemo(() => {
    if (!activePacket) return '';
    if (selectedTarget === 'warmDoor') return activePacket.warmDoorNote || '';
    const found = (activePacket.screeningAnswers || []).find((q) => q.id === selectedTarget);
    return found?.answer || '';
  }, [activePacket, selectedTarget]);

  if (!activeJob || !activePacket) return null;

  const handleAddCustomPortalQuestion = () => {
    const q = customQText.trim();
    if (!q) return notify?.('Paste an application portal question first.');
    const newId = `q-custom-${Date.now()}`;
    const drafted = draftCustomQuestionAnswer({ question: q, job: activeJob, resume });
    onAddCustomQuestion?.(activeJob.id, { id: newId, question: q, answer: drafted });
    setSelectedTarget(newId);
    setCustomQText('');
    setCustomQOpen(false);
    setResult(null);
    setAppliedWhich('');
    notify?.(`Drafted & saved custom question for ${activeJob.company}!`);
  };

  const handleConsultCoach = async (promptOverride = null) => {
    const clean = String(promptOverride ?? ideaInput).trim();
    if (!clean || busy) return;

    if (apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit(`Candid Response Coach (${activeJob.company})`);
      if (!ok) {
        onTriggerQuotaModal?.();
        return;
      }
    }

    setBusy(true);
    setAppliedWhich('');
    try {
      const res = await coachAndTailorResponse({
        targetLabel: activeOption?.label || 'Warm Door Note',
        currentText: currentDraftText,
        userIdea: clean,
        job: activeJob,
        resume,
        apiKey,
        model,
        uid,
      });
      setResult(res);
      if (promptOverride) setIdeaInput(clean);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') onTriggerQuotaModal?.();
      else notify?.(`Coach check paused: ${err?.message || 'please try again'}`);
    } finally {
      setBusy(false);
    }
  };

  const applyDraft = (text, which) => {
    if (!text) return;
    onUpdatePacketResponse?.(activeJob.id, selectedTarget, text);
    setAppliedWhich(which);
    notify?.(`Updated "${activeOption?.label}" for ${activeJob.company}!`);
  };

  const verdictStyle =
    result?.verdict === 'strong'
      ? { bg: 'var(--green-bg)', border: 'var(--green-border)', color: 'var(--green-text)', Icon: CheckCircle2 }
      : result?.verdict === 'dont_say'
        ? { bg: 'var(--red-bg)', border: 'var(--red-border)', color: 'var(--red-text)', Icon: ShieldAlert }
        : { bg: 'var(--amber-bg)', border: 'var(--amber-border)', color: 'var(--amber-text)', Icon: AlertTriangle };

  return (
    <section
      className="card stack"
      style={{
        background: 'linear-gradient(150deg, #FFFFFF 0%, #FAF6F2 62%, #F8EEF2 100%)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <GiaCartoonAvatar
            state={busy ? 'thinking' : result ? 'talking' : 'idle'}
            framing="closeup"
            size={compact ? 'sm' : 'md'}
            customAssets={customAvatarAssets}
          />
          <div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-rose">
                <MessageSquare size={11} /> Candid Career Coach · No Sugarcoating
              </span>
              <span className="badge badge-gold">Directly Updates Your Team Response</span>
            </div>
            <h2 style={{ fontSize: compact ? '1.12rem' : '1.25rem', marginTop: 5 }}>
              Tailor &amp; Reality-Check Your Message to {activeJob.company}
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.5 }}>
              Not sure if something is smart to tell the hiring team? Ask directly — or paste any custom portal question below. You will get an unvarnished career-coach verdict (zero feelings-coddling) and a 1-click updated answer.
            </p>
          </div>
        </div>

        {jobs.length > 1 && onSelectJob && (
          <select
            className="select"
            aria-label="Target company for response coaching"
            value={activeJob.id}
            onChange={(e) => {
              onSelectJob(e.target.value);
              setResult(null);
              setAppliedWhich('');
            }}
            style={{ maxWidth: 270, fontSize: '0.8rem', padding: '7px 10px' }}
          >
            {jobs.slice(0, 20).map((j) => (
              <option key={j.id} value={j.id}>
                {j.company} — {j.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Pick which message/answer to customize */}
      <div className="grid-2" style={{ gap: 12, alignItems: 'start' }}>
        <div className="stack" style={{ gap: 8 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <label className="label" htmlFor={`coach-target-${compact ? 'c' : 'f'}`} style={{ margin: 0 }}>
                1. Which Response Are You Sending to {activeJob.company}?
              </label>
              {onAddCustomQuestion && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setCustomQOpen((v) => !v)}
                >
                  <Plus size={12} /> {customQOpen ? 'Cancel' : 'Add Custom Question'}
                </button>
              )}
            </div>
            {customQOpen && (
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  marginBottom: 8,
                  padding: 8,
                  borderRadius: 10,
                  background: '#FFFDFB',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <input
                  className="input"
                  placeholder='Paste any portal question (e.g. "Why did you leave your last role?")'
                  value={customQText}
                  onChange={(e) => setCustomQText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomPortalQuestion();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleAddCustomPortalQuestion}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Draft &amp; Save
                </button>
              </div>
            )}
            <select
              id={`coach-target-${compact ? 'c' : 'f'}`}
              className="select"
              value={selectedTarget}
              onChange={(e) => {
                setSelectedTarget(e.target.value);
                setResult(null);
                setAppliedWhich('');
              }}
            >
              {targetOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="label" style={{ margin: 0 }}>Current Live Response (Editable)</label>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onCopy?.(currentDraftText, activeOption?.label || 'Team Response')}
            >
              <Copy size={12} /> Copy Live Text
            </button>
          </div>
          <textarea
            className="textarea"
            rows={7}
            value={currentDraftText}
            onChange={(e) => onUpdatePacketResponse?.(activeJob.id, selectedTarget, e.target.value)}
          />
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <div>
            <label className="label" htmlFor={`coach-idea-${compact ? 'c' : 'f'}`}>
              2. Ask the Coach or Tell Us What You Want to Say
            </label>
            <textarea
              id={`coach-idea-${compact ? 'c' : 'f'}`}
              className="textarea"
              rows={4}
              placeholder='Example: "I want to tell this company I applied using an AI site I built, but I am not sure if that is a good idea to say."'
              value={ideaInput}
              onChange={(e) => setIdeaInput(e.target.value)}
              disabled={busy}
            />
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              ['Mention AI tool I built?', 'I want to tell this company I applied using an AI site I made, but I am not sure if that is a good idea to say.'],
              ['Mention my layoff / gap?', 'Should I explain that I was laid off a few months ago in my note to the hiring manager?'],
              ['Ask about remote / pay?', 'Should I ask about salary range and remote flexibility in this first message?'],
              ['Make it shorter & sharper', 'Make this message shorter, punchier, and easier to read on mobile.'],
            ].map(([chipLabel, promptText]) => (
              <button
                key={chipLabel}
                type="button"
                className="btn btn-outline btn-sm"
                disabled={busy}
                onClick={() => handleConsultCoach(promptText)}
              >
                {chipLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !ideaInput.trim()}
            onClick={() => handleConsultCoach()}
          >
            <Send size={14} /> {busy ? 'Getting Blunt Coach Verdict...' : 'Get Blunt Coach Feedback & Rewrite'}
          </button>
        </div>
      </div>

      {/* Candid Career Coach Verdict & 1-Click Update Panel */}
      {result && (
        <div
          className="stack"
          style={{
            gap: 12,
            padding: '16px 18px',
            borderRadius: 14,
            background: '#FFFFFF',
            border: `1.5px solid ${verdictStyle.border}`,
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              background: verdictStyle.bg,
              border: `1px solid ${verdictStyle.border}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: verdictStyle.color, fontSize: '0.9rem' }}>
                <verdictStyle.Icon size={15} /> {result.verdictLabel}
              </strong>
              <span className="badge badge-gray">{result.mode}</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink)', marginTop: 7, lineHeight: 1.56 }}>
              <strong>Coach's Unvarnished Take:</strong> {result.bluntTake}
            </p>
            {result.whyRecruitersCare && (
              <p style={{ fontSize: '0.79rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.48 }}>
                <strong>Recruiter Reality:</strong> {result.whyRecruitersCare}
              </p>
            )}
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                Coach's Recommended Version
              </strong>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${appliedWhich === 'recommended' ? 'btn-green' : 'btn-primary'}`}
                  onClick={() => applyDraft(result.recommendedDraft, 'recommended')}
                >
                  {appliedWhich === 'recommended' ? <><Check size={13} /> Applied to Live Response</> : <><Sparkles size={13} /> Update Answer With This Version</>}
                </button>
                {result.includeAnywayDraft && result.includeAnywayDraft !== result.recommendedDraft && (
                  <button
                    type="button"
                    className={`btn btn-sm ${appliedWhich === 'override' ? 'btn-green' : 'btn-outline'}`}
                    onClick={() => applyDraft(result.includeAnywayDraft, 'override')}
                  >
                    {appliedWhich === 'override' ? <><Check size={13} /> Applied Override</> : 'Use Risky Angle Anyway (Best Framing)'}
                  </button>
                )}
              </div>
            </div>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 11,
                background: 'var(--surface-tint)',
                border: '1px solid var(--border)',
                fontSize: '0.83rem',
                lineHeight: 1.56,
                whiteSpace: 'pre-line',
                color: 'var(--ink)',
              }}
            >
              {result.recommendedDraft}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
