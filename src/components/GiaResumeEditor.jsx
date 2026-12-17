import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, Scissors, Send, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import {
  estimateResumePageCount,
  executeSectionDeletion,
  processGiaResumeCommand,
} from '../agents/giaResumeEditorAgent.js';

export default function GiaResumeEditor({
  resume,
  onUpdateResume,
  onSelectTemplate,
  apiKey,
  model,
  uid,
  customAvatarAssets,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  notify,
}) {
  const pageEst = estimateResumePageCount(resume);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle');
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'ed-welcome',
      role: 'gia',
      text: `Updating your resume shouldn't feel like a chore! Just tell me in plain English: describe a new job to add (title, company, dates, what you do), ask me to remove a section (I'll give you my honest resume-writer take first, and respect whatever you choose), or ask me to cut it down to 1 or 2 pages.`,
    },
  ]);

  const sendCommand = async (rawText) => {
    const clean = String(rawText || input || '').trim();
    if (!clean || busy) return;

    // Only use an AI credit when calling Gemini for rich new-role bullet drafting
    const isAddRole = /\b(add|new job|new role|new position|started working|i work at|i worked at|joined)\b/i.test(clean);
    if (isAddRole && apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit('Gia Conversational Resume Update');
      if (!ok) {
        onTriggerQuotaModal?.();
        return;
      }
    }

    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setBusy(true);
    setGiaState('thinking');

    try {
      const res = await processGiaResumeCommand({
        message: clean,
        resume,
        apiKey,
        model,
        uid,
      });

      if (res.intent === 'add_role' && res.proposedRole) {
        setUndoSnapshot(resume);
        onUpdateResume({
          ...resume,
          isSample: false,
          experience: [res.proposedRole, ...(resume.experience || [])],
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            addedRole: res.proposedRole,
          },
        ]);
        notify?.(`Gia added ${res.proposedRole.role} at ${res.proposedRole.company} to your Master Profile!`);
        setGiaState('celebrating');
        setTimeout(() => setGiaState('idle'), 3000);
      } else if (res.intent === 'add_skills' && res.items?.length) {
        setUndoSnapshot(resume);
        const existing = new Set((resume.technicalProficiencies || []).map((s) => s.toLowerCase()));
        const additions = res.items.filter((i) => !existing.has(i.toLowerCase()));
        onUpdateResume({
          ...resume,
          technicalProficiencies: [...(resume.technicalProficiencies || []), ...additions],
        });
        setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'gia', text: res.reply }]);
        notify?.(`Added ${additions.length} skill(s) to your Master Profile.`);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 2400);
      } else if (res.intent === 'add_certifications' && res.items?.length) {
        setUndoSnapshot(resume);
        const existing = new Set((resume.certifications || []).map((s) => s.toLowerCase()));
        const additions = res.items.filter((i) => !existing.has(i.toLowerCase()));
        onUpdateResume({
          ...resume,
          certifications: [...(resume.certifications || []), ...additions],
        });
        setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'gia', text: res.reply }]);
        notify?.(`Added ${additions.length} certification(s) to your Master Profile.`);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 2400);
      } else if (res.intent === 'remove_section' && res.pendingDeleteAction) {
        // Advisory FIRST — user makes final call!
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            advisory: {
              recommendation: res.recommendation,
              target: res.pendingDeleteAction,
              resolved: null, // null | 'deleted' | 'kept'
            },
          },
        ]);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 3200);
      } else if (res.intent === 'trim_pages') {
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            trimPlan: {
              targetPages: res.targetPages,
              currentEstimate: res.currentEstimate,
              afterEstimate: res.afterEstimate,
              cutSuggestions: res.cutSuggestions || [],
              proposedTrimmedResume: res.proposedTrimmedResume,
              suggestCompactTemplate: res.suggestCompactTemplate,
              applied: false,
            },
          },
        ]);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 3200);
      } else {
        setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'gia', text: res.reply }]);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 2600);
      }
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') onTriggerQuotaModal?.();
      else notify?.(`Gia Resume Editor error: ${err?.message || 'please try again'}`);
      setGiaState('idle');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = (msgId, target) => {
    setUndoSnapshot(resume);
    const updated = executeSectionDeletion(resume, target);
    onUpdateResume(updated);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, advisory: { ...m.advisory, resolved: 'deleted' } } : m)),
      {
        id: `g-del-${Date.now()}`,
        role: 'gia',
        text: `Totally your call — you know your career story best! I have removed ${target.label} cleanly from your Master Profile. If you ever want it back, just click "Undo Last Edit" above.`,
      },
    ]);
    notify?.(`Removed ${target.label} from your Master Profile.`);
  };

  const handleKeepSection = (msgId, target) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, advisory: { ...m.advisory, resolved: 'kept' } } : m)),
      {
        id: `g-keep-${Date.now()}`,
        role: 'gia',
        text: `Smart move! Keeping ${target.label} protects your ATS keyword strength and timeline clarity.`,
      },
    ]);
  };

  const handleApplyTrimPlan = (msgId, trimPlan) => {
    if (!trimPlan?.proposedTrimmedResume) return;
    setUndoSnapshot(resume);
    onUpdateResume(trimPlan.proposedTrimmedResume);
    if (trimPlan.suggestCompactTemplate && onSelectTemplate) {
      onSelectTemplate('compact-onepage');
    }
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, trimPlan: { ...m.trimPlan, applied: true } } : m)),
      {
        id: `g-trim-${Date.now()}`,
        role: 'gia',
        text: `Done! I applied your ${trimPlan.targetPages}-page trim plan cleanly (now ~${trimPlan.afterEstimate.displayPages} · ${trimPlan.afterEstimate.totalWords} words) while keeping every top metric intact.${trimPlan.suggestCompactTemplate ? ' I also pre-selected our "One-Page Power Dense" template in Tab 5 for an effortless 1-page fit.' : ''}`,
      },
    ]);
    notify?.(`Applied Gia's Smart ${trimPlan.targetPages}-Page Trim Plan!`);
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    onUpdateResume(undoSnapshot);
    setUndoSnapshot(null);
    setMessages((prev) => [
      ...prev,
      { id: `g-undo-${Date.now()}`, role: 'gia', text: 'No problem at all — I restored your previous Master Profile version right away!' },
    ]);
    notify?.('Restored previous resume version.');
  };

  return (
    <section
      className="card stack"
      style={{
        background: 'linear-gradient(145deg, #FFFFFF 0%, #FAF6F2 65%, #F8EEF2 100%)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <GiaCartoonAvatar
            state={giaState}
            isSpeaking={giaState === 'talking'}
            framing="closeup"
            size="md"
            customAssets={customAvatarAssets}
          />
          <div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-rose"><Sparkles size={11} /> Conversational Resume Editor</span>
              <span className={`badge ${pageEst.estimatedPages <= 1.08 ? 'badge-green' : 'badge-gold'}`}>
                Est. Length: {pageEst.displayPages} ({pageEst.totalWords} words · {pageEst.totalBullets} bullets)
              </span>
            </div>
            <h2 style={{ fontSize: '1.3rem', marginTop: 6 }}>
              Just Tell Gia How to Update Your Resume
            </h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', marginTop: 3 }}>
              Add a new job in plain English, ask whether to remove a section (with honest resume-writer advice), or trim cleanly to 1 or 2 pages.
            </p>
          </div>
        </div>

        {undoSnapshot && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleUndo}>
            <RotateCcw size={13} /> Undo Last Gia Edit
          </button>
        )}
      </div>

      {/* Quick 1-Click Starter Actions */}
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() =>
            setInput(
              'Add my new job as Senior Operations Manager at Stripe in Austin, TX starting March 2025 to Present. I led quarterly launch readiness across 6 teams, cut client onboarding time by 32%, and built weekly executive KPI dashboards.'
            )
          }
        >
          + Add a New Job (Sample Prompt)
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          disabled={busy}
          onClick={() => sendCommand('Cut my resume down to 1 page')}
        >
          <Scissors size={12} /> Cut Resume to 1 Page
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={busy}
          onClick={() => sendCommand('Remove my oldest job')}
        >
          <Trash2 size={12} /> Ask Gia: Remove Oldest Job?
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={busy}
          onClick={() => sendCommand('Remove my Education section')}
        >
          Ask Gia: Remove Education?
        </button>
      </div>

      {/* Live Editing Conversation */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxHeight: 380,
          overflowY: 'auto',
          paddingRight: 4,
        }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: m.role === 'user' ? '82%' : '98%',
              padding: '12px 15px',
              borderRadius: 14,
              background: m.role === 'user' ? 'var(--accent)' : '#FFFFFF',
              color: m.role === 'user' ? '#FFFFFF' : 'var(--ink)',
              border: m.role === 'user' ? 'none' : '1px solid var(--border)',
              boxShadow: m.role === 'user' ? 'none' : '0 2px 8px rgba(28,36,33,0.03)',
            }}
          >
            <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.8, marginBottom: 4 }}>
              {m.role === 'user' ? 'You' : 'Gia · Executive Resume Writer'}
            </div>
            <div style={{ fontSize: '0.85rem', lineHeight: 1.56, whiteSpace: 'pre-line' }}>{m.text}</div>

            {/* Added Role Confirmation Card */}
            {m.addedRole && (
              <div style={{ marginTop: 10, padding: '11px 13px', borderRadius: 11, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <strong style={{ fontSize: '0.85rem', color: 'var(--green-text)' }}>
                    ✓ Added to Master Profile: {m.addedRole.role} · {m.addedRole.company}
                  </strong>
                  <span className="badge badge-green">{m.addedRole.dates}</span>
                </div>
                <ul style={{ margin: '6px 0 0 18px', padding: 0, fontSize: '0.8rem', color: 'var(--ink)', lineHeight: 1.48 }}>
                  {m.addedRole.facts.map((f) => (
                    <li key={f.id}>
                      <strong>{f.id}:</strong> {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Smart Removal Advisory Card (User Always Has Final Say!) */}
            {m.advisory && (
              <div
                style={{
                  marginTop: 10,
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: m.advisory.recommendation === 'keep' ? 'var(--amber-bg)' : 'var(--green-bg)',
                  border: `1px solid ${m.advisory.recommendation === 'keep' ? 'var(--amber-border)' : 'var(--green-border)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  {m.advisory.recommendation === 'keep' ? (
                    <ShieldAlert size={14} style={{ color: 'var(--amber-text)' }} />
                  ) : (
                    <CheckCircle2 size={14} style={{ color: 'var(--green-text)' }} />
                  )}
                  <strong style={{ fontSize: '0.82rem', color: 'var(--ink)' }}>
                    {m.advisory.recommendation === 'keep'
                      ? `Gia's Honest Advice: Recommend Keeping "${m.advisory.target.label}"`
                      : `Gia's Honest Advice: Safe to Remove "${m.advisory.target.label}"`}
                  </strong>
                </div>
                {m.advisory.resolved === null ? (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleConfirmDelete(m.id, m.advisory.target)}
                    >
                      Yes, Go Ahead &amp; Delete It
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleKeepSection(m.id, m.advisory.target)}
                    >
                      Keep It (Good Catch, Gia)
                    </button>
                  </div>
                ) : (
                  <span className={`badge ${m.advisory.resolved === 'deleted' ? 'badge-rose' : 'badge-green'}`}>
                    {m.advisory.resolved === 'deleted' ? '✓ Deleted at your request' : '✓ Kept in Master Profile'}
                  </span>
                )}
              </div>
            )}

            {/* Smart Page-Trimming Plan Card */}
            {m.trimPlan && (
              <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 12, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--ink)' }}>
                    Smart {m.trimPlan.targetPages}-Page Cutting Plan ({m.trimPlan.currentEstimate.displayPages} → ~{m.trimPlan.afterEstimate.displayPages})
                  </strong>
                  {!m.trimPlan.applied && m.trimPlan.cutSuggestions.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleApplyTrimPlan(m.id, m.trimPlan)}
                    >
                      <Scissors size={12} /> Apply Gia's Smart Trim Plan
                    </button>
                  )}
                  {m.trimPlan.applied && <span className="badge badge-green">✓ Trim Plan Applied</span>}
                </div>
                {m.trimPlan.cutSuggestions.length > 0 && (
                  <ul style={{ margin: '8px 0 0 18px', padding: 0, fontSize: '0.8rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
                    {m.trimPlan.cutSuggestions.map((c) => (
                      <li key={c.id}>
                        <strong style={{ color: 'var(--ink)' }}>{c.area}:</strong> {c.action}{' '}
                        <span className="badge badge-gold" style={{ fontSize: '0.67rem', padding: '1px 6px' }}>{c.saves}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendCommand(input);
        }}
        style={{ display: 'flex', gap: 8 }}
      >
        <input
          className="input"
          placeholder='Tell Gia: "Add my new job at...", "Remove my Education section", or "Cut my resume down to 1 page"...'
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
        />
        <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
          <Send size={14} /> {busy ? 'Updating...' : 'Tell Gia'}
        </button>
      </form>
    </section>
  );
}
