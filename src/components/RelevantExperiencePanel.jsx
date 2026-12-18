import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildSuggestedExperiencePrompts,
  craftRelevantExperienceDraft,
} from '../agents/relevantExperienceTailor.js';
import { isCurrentRole } from '../editorialEngine.js';

export default function RelevantExperiencePanel({
  resume,
  activeJob,
  activePacket,
  onApplyRelevantExperience,
  onRemoveRelevantExperience,
  apiKey,
  model,
  uid,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  notify,
}) {
  const [noteInput, setNoteInput] = useState('');
  const [targetRoleId, setTargetRoleId] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [editableBullets, setEditableBullets] = useState([]);
  const [editableSummary, setEditableSummary] = useState('');
  const [includeSummary, setIncludeSummary] = useState(true);
  const [alsoSaveToMaster, setAlsoSaveToMaster] = useState(false);

  // Reset pending draft cleanly whenever user switches jobs
  useEffect(() => {
    setDraft(null);
    setEditableBullets([]);
    setEditableSummary('');
    setTargetRoleId('auto');
  }, [activeJob?.id]);

  const suggestedChips = useMemo(
    () => buildSuggestedExperiencePrompts(activeJob),
    [activeJob?.id, activeJob?.company, activeJob?.title, (activeJob?.missingSkills || []).join(',')]
  );

  if (!activeJob || !activePacket) return null;

  const handleCraft = async (overrideText = null) => {
    const clean = String(overrideText ?? noteInput).trim();
    if (!clean || busy) return;

    if (apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit(`Weave Relevant Experience (${activeJob.company})`);
      if (!ok) {
        onTriggerQuotaModal?.();
        return;
      }
    }

    setBusy(true);
    try {
      const res = await craftRelevantExperienceDraft({
        userInput: clean,
        targetRoleId,
        job: activeJob,
        packet: activePacket,
        resume,
        apiKey,
        model,
        uid,
      });
      setDraft(res);
      if (res.status === 'ready') {
        setEditableBullets(res.bullets || []);
        setEditableSummary(res.proposedSummary || '');
        setIncludeSummary(Boolean(res.proposedSummary && res.proposedSummary !== activePacket.tailoredSummary));
      }
      if (overrideText) setNoteInput(clean);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') onTriggerQuotaModal?.();
      else notify?.(`Could not craft experience draft: ${err?.message || 'please try again'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmApply = () => {
    if (!draft || draft.status !== 'ready') return;
    const finalDraft = {
      ...draft,
      bullets: editableBullets.filter((b) => String(b.text || '').trim().length >= 8),
      proposedSummary: editableSummary.trim(),
    };
    if (finalDraft.targetRoleId !== 'summary_only' && !finalDraft.bullets.length && !includeSummary) {
      return notify?.('Keep at least one bullet or enable Summary update before applying.');
    }
    onApplyRelevantExperience?.({
      jobId: activeJob.id,
      draft: finalDraft,
      originalNote: noteInput.trim(),
      includeSummaryUpdate: includeSummary,
      alsoSaveToMaster,
    });
    setDraft(null);
    setEditableBullets([]);
    setEditableSummary('');
    setNoteInput('');
    setAlsoSaveToMaster(false);
  };

  const history = activePacket.addedContextHistory || [];

  return (
    <section
      className="card stack"
      style={{
        background: 'linear-gradient(150deg, #FFFFFF 0%, #FAF6F2 65%, #F8EEF2 100%)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="badge badge-rose">
              <Sparkles size={11} /> Relevant Experience Weaver
            </span>
            <span className="badge badge-gold">Tailored for {activeJob.company} · Zero Fabrication</span>
          </div>
          <h3 style={{ fontSize: '1.1rem', marginTop: 6 }}>
            Have Relevant Experience Not Highlighted Yet? Communicate It Here
          </h3>
          <p style={{ fontSize: '0.81rem', color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.5 }}>
            For example: applying to <strong>{activeJob.company}</strong> and want to show how you incorporated AI into your job, led a side project, or used a skill from the posting? Type it in plain English — Gia turns your real experience into tense-verified, human resume bullets and weaves it into your tailored summary &amp; skills.
          </p>
        </div>
      </div>

      {/* Quick-fill starter ideas */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ink-muted)' }}>Quick examples:</span>
        {suggestedChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            className="btn btn-outline btn-sm"
            disabled={busy}
            onClick={() => setNoteInput(chip.text)}
          >
            <Plus size={11} /> {chip.label}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ gap: 12, alignItems: 'end' }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="label" htmlFor="relevant-exp-input">
            Tell Us Your Real Experience to Highlight for {activeJob.title} at {activeJob.company}
          </label>
          <textarea
            id="relevant-exp-input"
            className="textarea"
            rows={3}
            placeholder={`Example: "I have worked to incorporate AI into my job — I built reusable ChatGPT prompt templates for my team, automated weekly reporting saving 5 hours a week, and trained 12 colleagues on safe AI workflows."`}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            disabled={busy}
          />
        </div>

        <div>
          <label className="label" htmlFor="relevant-exp-role">
            Where Should This Experience Be Placed?
          </label>
          <select
            id="relevant-exp-role"
            className="select"
            value={targetRoleId}
            onChange={(e) => setTargetRoleId(e.target.value)}
            disabled={busy}
          >
            <option value="auto">Auto-match best role (Recommended)</option>
            {(activePacket.tailoredRoles || []).map((r) => (
              <option key={r.roleId} value={r.roleId}>
                {r.role} · {r.company} ({isCurrentRole(r.dates, r.isCurrent) ? 'Present Tense' : 'Past Tense'})
              </option>
            ))}
            <option value="summary_only">Tailored Summary &amp; Skills Only</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || noteInput.trim().length < 6}
            onClick={() => handleCraft()}
          >
            <Sparkles size={14} /> {busy ? 'Crafting Verified Bullets...' : `Draft Tailored Bullets for ${activeJob.company}`}
          </button>
        </div>
      </div>

      {/* Refused Fabrication or Needs Detail Alert */}
      {draft && (draft.status === 'refused_fabrication' || draft.status === 'needs_detail') && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: draft.status === 'refused_fabrication' ? 'var(--red-bg)' : 'var(--amber-bg)',
            border: `1px solid ${draft.status === 'refused_fabrication' ? 'var(--red-border)' : 'var(--amber-border)'}`,
            color: draft.status === 'refused_fabrication' ? 'var(--red-text)' : 'var(--amber-text)',
            fontSize: '0.83rem',
            lineHeight: 1.5,
            display: 'flex',
            gap: 8,
            alignItems: 'flex-start',
          }}
        >
          <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{draft.status === 'refused_fabrication' ? 'Truth-Lock Protection:' : 'Add a Little More Detail:'}</strong>{' '}
            {draft.coachNote}
          </div>
        </div>
      )}

      {/* Editable Preview & 1-Click Apply Card */}
      {draft && draft.status === 'ready' && (
        <div
          className="stack"
          style={{
            gap: 12,
            padding: '15px 17px',
            borderRadius: 14,
            background: '#FFFFFF',
            border: '1.5px solid var(--accent)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-green">
                <CheckCircle2 size={11} /> Ready to Apply
              </span>
              <span className="badge badge-gray">Placement: {draft.targetRoleLabel}</span>
              <span className="badge badge-gold">{draft.mode}</span>
            </div>
            {(draft.newlyCoveredKeywords || []).length > 0 && (
              <span className="badge badge-green">
                +{draft.newlyCoveredKeywords.length} Missing ATS Keyword{draft.newlyCoveredKeywords.length > 1 ? 's' : ''} Covered!
              </span>
            )}
          </div>

          <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', lineHeight: 1.5, margin: 0 }}>
            {draft.coachNote}
          </p>

          {draft.targetRoleId !== 'summary_only' && editableBullets.length > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="label" style={{ margin: 0 }}>
                Proposed Verified Resume Bullet{editableBullets.length > 1 ? 's' : ''} (Editable)
              </div>
              {editableBullets.map((b, idx) => (
                <div key={b.id || idx} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <textarea
                    className="textarea"
                    rows={2}
                    style={{ flex: 1, fontSize: '0.84rem' }}
                    value={b.text}
                    onChange={(e) =>
                      setEditableBullets((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x))
                      )
                    }
                  />
                  {editableBullets.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-label={`Remove proposed bullet ${idx + 1}`}
                      onClick={() => setEditableBullets((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {draft.addedSkills?.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                Verified Skills to Surface:
              </span>
              {draft.addedSkills.map((s) => (
                <span key={s} className="chip chip-match">✓ {s}</span>
              ))}
            </div>
          )}

          <div className="stack" style={{ gap: 6 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeSummary}
                onChange={(e) => setIncludeSummary(e.target.checked)}
              />
              Also weave this highlight into the Tailored Summary for {activeJob.company}
            </label>
            {includeSummary && (
              <textarea
                className="textarea"
                rows={3}
                style={{ fontSize: '0.83rem' }}
                value={editableSummary}
                onChange={(e) => setEditableSummary(e.target.value)}
              />
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: 'var(--ink-2)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={alsoSaveToMaster}
              onChange={(e) => setAlsoSaveToMaster(e.target.checked)}
            />
            Also save these bullets &amp; skills to my Step 1 Master Profile so future jobs inherit them automatically
          </label>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmApply}>
              <Check size={14} /> Apply to Tailored Resume for {activeJob.company}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setDraft(null);
                setEditableBullets([]);
              }}
            >
              Discard Draft
            </button>
          </div>
        </div>
      )}

      {/* History of Applied Relevant Experience Additions (with 1-click Undo / Remove) */}
      {history.length > 0 && (
        <div
          className="stack"
          style={{
            gap: 8,
            paddingTop: 10,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div className="label" style={{ margin: 0 }}>
            Communicated Experience Woven Into This {activeJob.company} Resume ({history.length})
          </div>
          {history.map((entry) => (
            <div
              key={entry.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                padding: '9px 12px',
                borderRadius: 10,
                background: '#FFFFFF',
                border: '1px solid var(--border)',
                fontSize: '0.8rem',
              }}
            >
              <div style={{ flex: '1 1 280px' }}>
                <strong style={{ color: 'var(--ink)' }}>{entry.targetRoleLabel}</strong>
                {entry.addedBulletIds?.length > 0 && (
                  <span className="badge badge-green" style={{ marginLeft: 8 }}>
                    +{entry.addedBulletIds.length} bullet{entry.addedBulletIds.length > 1 ? 's' : ''}
                  </span>
                )}
                {entry.addedSkills?.length > 0 && (
                  <span className="badge badge-gold" style={{ marginLeft: 6 }}>
                    {entry.addedSkills.slice(0, 3).join(', ')}
                  </span>
                )}
                <div style={{ color: 'var(--ink-2)', marginTop: 2, fontSize: '0.76rem' }}>
                  “{entry.note.slice(0, 140)}{entry.note.length > 140 ? '…' : ''}”
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onRemoveRelevantExperience?.(activeJob.id, entry.id)}
              >
                <RotateCcw size={12} /> Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
