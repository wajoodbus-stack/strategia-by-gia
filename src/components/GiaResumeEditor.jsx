import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Send, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import {
  executeSectionDeletion,
  processGiaResumeCommand,
} from '../agents/giaResumeEditorAgent.js';

export default function GiaResumeEditor({
  resume,
  onUpdateResume,
  onOpenFinalResumes,
  apiKey,
  model,
  uid,
  customAvatarAssets,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  notify,
}) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle');
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [lastAddedRoleId, setLastAddedRoleId] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'ed-welcome',
      role: 'gia',
      text: `Updating your parsed resume shouldn't feel like a chore! Tell me in plain English: add a new job, add bullets to an existing job (or the one I just added), combine two duplicate jobs, add skills/certifications, or ask whether to remove a section.`,
    },
  ]);

  const sendCommand = async (rawText) => {
    const clean = String(rawText || input || '').trim();
    if (!clean || busy) return;

    // Only use an AI action when calling Gemini for rich new-role or bullet drafting
    const usesAiDraft = /\b(add|new job|new role|new position|started working|i work at|i worked at|joined|bullet|bullets)\b/i.test(clean) && !/\b(combine|merge|remove|delete)\b/i.test(clean);
    if (usesAiDraft && apiKey && onCheckConsumeCredit) {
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
        lastAddedRoleId,
        apiKey,
        model,
        uid,
      });

      if (res.intent === 'add_role' && res.proposedRole) {
        setUndoSnapshot(resume);
        setLastAddedRoleId(res.proposedRole.id);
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
      } else if (res.intent === 'add_bullets_to_role' && res.updatedRole) {
        setUndoSnapshot(resume);
        setLastAddedRoleId(res.updatedRole.id);
        onUpdateResume({
          ...resume,
          isSample: false,
          experience: (resume.experience || []).map((r, idx) =>
            idx === res.targetRoleIndex ? res.updatedRole : r
          ),
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            addedRole: {
              ...res.updatedRole,
              facts: res.addedFacts,
              _labelOverride: `✓ Added ${res.addedFacts.length} Bullet(s) to Existing Role: ${res.updatedRole.role} · ${res.updatedRole.company}`,
            },
          },
        ]);
        notify?.(`Added ${res.addedFacts.length} bullet(s) to ${res.updatedRole.company} (no duplicate role created).`);
        setGiaState('celebrating');
        setTimeout(() => setGiaState('idle'), 2800);
      } else if (res.intent === 'merge_roles' && res.nextExperience) {
        setUndoSnapshot(resume);
        setLastAddedRoleId(res.mergedRole?.id || '');
        onUpdateResume({
          ...resume,
          isSample: false,
          experience: res.nextExperience,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            addedRole: res.mergedRole
              ? {
                  ...res.mergedRole,
                  _labelOverride: `✓ Combined Into One Role: ${res.mergedRole.role} · ${res.mergedRole.company}`,
                }
              : null,
          },
        ]);
        notify?.(`Combined roles cleanly into ${res.mergedRole?.role} at ${res.mergedRole?.company}!`);
        setGiaState('celebrating');
        setTimeout(() => setGiaState('idle'), 2800);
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
        // Keep Master Profile complete on Tab 1 — guide them cleanly to Step 5 Final Resumes!
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: `Great instinct—I recommend keeping your Master Profile here complete so StrateGia matches you to every role you qualify for! To cut a tailored resume down to ${res.targetPages} page${res.targetPages > 1 ? 's' : ''} right beside the live visual preview (without ever erasing facts from your Master Profile), use my Page-Length Trimmer in Step 5 · Final Resumes.`,
            redirectToFinalResumes: true,
          },
        ]);
        setGiaState('talking');
        setTimeout(() => setGiaState('idle'), 2600);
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
        text: `Totally your call — you know your career story best! I have removed ${target.label} cleanly from your Master Profile. If you ever want it back, just click "Undo Last Gia Edit" above.`,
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
              <span className="badge badge-rose"><Sparkles size={11} /> Conversational Master Profile Updater</span>
              <span className="badge badge-green">
                {(resume?.experience || []).length} Verified Role{(resume?.experience || []).length === 1 ? '' : 's'} Saved
              </span>
            </div>
            <h2 style={{ fontSize: '1.3rem', marginTop: 6 }}>
              Just Tell Gia How to Update Your Resume
            </h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', marginTop: 3 }}>
              Add a new job, add bullets directly to an existing role, combine duplicate jobs, add skills/certs, or ask whether to remove a section. (You can also edit or add everything manually below!)
            </p>
          </div>
        </div>

        {undoSnapshot && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleUndo}>
            <RotateCcw size={13} /> Undo Last Gia Edit
          </button>
        )}
      </div>

      {/* Quick 1-Click Starter Actions (Master Profile Updates Only) */}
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
          + Add a New Job
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() =>
            setInput(
              `Add bullets to my ${resume?.experience?.[0]?.company || 'latest'} job: Automated weekly status reporting saving 5 hours per week; Partnered with 3 product leads to streamline quarterly launches.`
            )
          }
        >
          + Add Bullets to Existing Job
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => setInput('Combine the top two jobs on my resume')}
        >
          Combine Two Roles
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => setInput('Add SQL, Tableau, and Salesforce to my skills.')}
        >
          + Add Skills / Tools
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={busy}
          onClick={() => sendCommand('Remove my oldest job')}
        >
          <Trash2 size={12} /> Ask Gia: Remove Oldest Job?
        </button>
      </div>

      {/* Live Editing Conversation */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxHeight: 360,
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
                    {m.addedRole._labelOverride || `✓ Added to Master Profile: ${m.addedRole.role} · ${m.addedRole.company}`}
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

            {/* Redirect helper if user types page-trimming in Tab 1 */}
            {m.redirectToFinalResumes && onOpenFinalResumes && (
              <div style={{ marginTop: 10 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={onOpenFinalResumes}>
                  Open Live Page Trimmer in Step 5 <ArrowRight size={13} />
                </button>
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
          placeholder='Tell Gia: "Add my new job at...", "Add SQL and Tableau to my skills", or "Remove my oldest job"...'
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

