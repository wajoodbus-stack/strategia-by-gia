import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Link2,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { sanitizeUrl } from '../urlUtils.js';
import {
  buildRoleWithOfficialPosting,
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
  const [mode, setMode] = useState('add_posting'); // 'add_posting' | 'chat'
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle');
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [lastAddedRoleId, setLastAddedRoleId] = useState('');

  // Structured "Add Job + Pull from Official Posting" form state
  const [jobForm, setJobForm] = useState({
    role: '',
    company: '',
    startDate: '',
    endDate: '',
    isCurrent: true,
    location: '',
    userTasks: '',
    postingUrl: '',
    postingText: '',
  });
  const [showPastePosting, setShowPastePosting] = useState(false);

  const [messages, setMessages] = useState([
    {
      id: 'ed-welcome',
      role: 'gia',
      text: `Updating your resume shouldn't feel like a chore! Fill in your Job Title, Company, Start Date, and whatever tasks you feel like typing — I can pull the rest of the bullets from the official job posting, or switch to Chat to tell me in plain English.`,
    },
  ]);

  const applyAddedRoleResult = (res) => {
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
        postingMeta: res.postingMeta || null,
        extraPostingBullets: res.extraPostingBullets || [],
      },
    ]);
    const pulledCount = (res.proposedRole.facts || []).filter((f) => f.source === 'official_posting').length;
    notify?.(
      pulledCount > 0
        ? `Added ${res.proposedRole.role} at ${res.proposedRole.company} with ${pulledCount} bullet(s) pulled from the official posting!`
        : `Gia added ${res.proposedRole.role} at ${res.proposedRole.company} to your Master Profile!`
    );
    setGiaState('celebrating');
    setTimeout(() => setGiaState('idle'), 3000);
  };

  // Toggle any bullet on/off directly in the live Master Profile from Gia's confirmation checklist
  const handleToggleRoleBullet = (roleId, factItem) => {
    const targetRole = (resume?.experience || []).find((r) => r.id === roleId);
    if (!targetRole) return;
    const exists = (targetRole.facts || []).some((f) => f.text === factItem.text);
    setUndoSnapshot(resume);
    const nextExp = (resume.experience || []).map((r) => {
      if (r.id !== roleId) return r;
      if (exists) {
        return { ...r, facts: (r.facts || []).filter((f) => f.text !== factItem.text) };
      }
      return { ...r, facts: [...(r.facts || []), factItem] };
    });
    onUpdateResume({ ...resume, isSample: false, experience: nextExp });
    notify?.(exists ? 'Removed bullet from this role.' : 'Added official-posting bullet to this role.');
  };

  const handleAddExtraPostingBullet = (msgId, roleId, bulletText) => {
    const targetRole = (resume?.experience || []).find((r) => r.id === roleId);
    if (!targetRole) return;
    let maxN = 0;
    for (const r of resume?.experience || []) {
      for (const f of r.facts || []) {
        const m = String(f.id || '').match(/(\d+)/);
        if (m) maxN = Math.max(maxN, Number(m[1]));
      }
    }
    for (const msg of messages) {
      for (const f of msg.addedRole?.facts || []) {
        const m = String(f.id || '').match(/(\d+)/);
        if (m) maxN = Math.max(maxN, Number(m[1]));
      }
    }
    const newFact = {
      id: `FACT-${String(maxN + 1).padStart(2, '0')}`,
      text: bulletText,
      source: 'official_posting',
    };
    setUndoSnapshot(resume);
    const nextExp = (resume.experience || []).map((r) =>
      r.id === roleId ? { ...r, facts: [...(r.facts || []), newFact] } : r
    );
    onUpdateResume({ ...resume, isSample: false, experience: nextExp });
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              addedRole: m.addedRole
                ? { ...m.addedRole, facts: [...(m.addedRole.facts || []), newFact] }
                : m.addedRole,
              extraPostingBullets: (m.extraPostingBullets || []).filter((x) => x !== bulletText),
            }
          : m
      )
    );
    notify?.(`Added extra bullet from official posting to ${targetRole.company}.`);
  };

  const handleStructuredAddJob = async (e) => {
    e.preventDefault();
    if (busy) return;
    const roleVal = jobForm.role.trim();
    const companyVal = jobForm.company.trim();
    const startVal = jobForm.startDate.trim();
    if (!roleVal || !companyVal) {
      notify?.('Please enter at least your Job Title and Company name.');
      return;
    }

    if (apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit('Gia Add Job & Pull Official Posting');
      if (!ok) {
        onTriggerQuotaModal?.();
        return;
      }
    }

    const userSummary = [
      `Add ${roleVal} at ${companyVal} (${startVal || '2025'} – ${jobForm.isCurrent ? 'Present' : jobForm.endDate.trim() || 'Present'})`,
      jobForm.userTasks.trim() ? `My notes: ${jobForm.userTasks.trim()}` : '',
      jobForm.postingUrl.trim() ? `Posting link: ${jobForm.postingUrl.trim()}` : '',
      jobForm.postingText.trim() ? 'Using pasted official job posting text' : '',
    ]
      .filter(Boolean)
      .join(' · ');

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: userSummary }]);
    setBusy(true);
    setGiaState('thinking');

    try {
      const res = await buildRoleWithOfficialPosting({
        role: roleVal,
        company: companyVal,
        location: jobForm.location.trim(),
        startDate: startVal || '2025',
        endDate: jobForm.isCurrent ? 'Present' : jobForm.endDate.trim() || 'Present',
        isCurrent: jobForm.isCurrent,
        userTasks: jobForm.userTasks.trim(),
        postingUrl: jobForm.postingUrl.trim(),
        postingText: jobForm.postingText.trim(),
        resume,
        apiKey,
        model,
        uid,
        autoLookupPosting: true,
      });

      if (res?.proposedRole) {
        applyAddedRoleResult(res);
        setJobForm({
          role: '',
          company: '',
          startDate: '',
          endDate: '',
          isCurrent: true,
          location: '',
          userTasks: '',
          postingUrl: '',
          postingText: '',
        });
        setShowPastePosting(false);
      }
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED') onTriggerQuotaModal?.();
      else notify?.(`Gia Resume Editor error: ${err?.message || 'please try again'}`);
      setGiaState('idle');
    } finally {
      setBusy(false);
    }
  };

  const sendCommand = async (rawText) => {
    const clean = String(rawText || input || '').trim();
    if (!clean || busy) return;

    const usesAiDraft =
      /\b(add|new job|new role|new position|started working|i work at|i worked at|joined|bullet|bullets|job title|company|start date)\b/i.test(
        clean
      ) && !/\b(combine|merge|remove|delete)\b/i.test(clean);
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
        applyAddedRoleResult(res);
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
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: res.reply,
            advisory: {
              recommendation: res.recommendation,
              target: res.pendingDeleteAction,
              resolved: null,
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
              <span className="badge badge-rose"><Sparkles size={11} /> Master Profile Auto-Updater</span>
              <span className="badge badge-green">
                {(resume?.experience || []).length} Verified Role{(resume?.experience || []).length === 1 ? '' : 's'} Saved
              </span>
            </div>
            <h2 style={{ fontSize: '1.3rem', marginTop: 6 }}>
              Tell Gia How to Update Your Resume
            </h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-2)', marginTop: 3 }}>
              Type your job title, company, start date, and whatever tasks you remember — Gia automatically pulls the rest of the bullets from the official job posting so you can check off what applies.
            </p>
          </div>
        </div>

        {undoSnapshot && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleUndo}>
            <RotateCcw size={13} /> Undo Last Gia Edit
          </button>
        )}
      </div>

      {/* Mode Switcher: Structured Job + Official Posting Puller vs Freeform Chat */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-sm ${mode === 'add_posting' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setMode('add_posting')}
        >
          <Briefcase size={13} /> Add Job + Pull from Official Posting
        </button>
        <button
          type="button"
          className={`btn btn-sm ${mode === 'chat' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setMode('chat')}
        >
          <MessageSquare size={13} /> Quick Chat with Gia (Bullets, Skills, Merge, Remove)
        </button>
      </div>

      {/* MODE 1: STRUCTURED ADD JOB + OFFICIAL POSTING BULLET PULLER */}
      {mode === 'add_posting' && (
        <form
          onSubmit={handleStructuredAddJob}
          className="stack"
          style={{
            gap: 11,
            padding: '15px 16px',
            borderRadius: 14,
            background: '#FFFFFF',
            border: '1px solid var(--border-strong)',
          }}
        >
          <div className="grid-3" style={{ gap: 10 }}>
            <div>
              <label className="label" htmlFor="gia-job-title">Job Title *</label>
              <input
                id="gia-job-title"
                className="input"
                placeholder="e.g. Senior Operations Manager"
                value={jobForm.role}
                onChange={(e) => setJobForm((f) => ({ ...f, role: e.target.value }))}
                disabled={busy}
              />
            </div>
            <div>
              <label className="label" htmlFor="gia-job-company">Company *</label>
              <input
                id="gia-job-company"
                className="input"
                placeholder="e.g. Stripe, OpenAI, Datadog..."
                value={jobForm.company}
                onChange={(e) => setJobForm((f) => ({ ...f, company: e.target.value }))}
                disabled={busy}
              />
            </div>
            <div>
              <label className="label" htmlFor="gia-job-start">Start Date *</label>
              <input
                id="gia-job-start"
                className="input"
                placeholder="e.g. March 2024 or 03/2024"
                value={jobForm.startDate}
                onChange={(e) => setJobForm((f) => ({ ...f, startDate: e.target.value }))}
                disabled={busy}
              />
            </div>
          </div>

          <div className="grid-3" style={{ gap: 10, alignItems: 'end' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', fontWeight: 600, paddingBottom: 10, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={jobForm.isCurrent}
                onChange={(e) => setJobForm((f) => ({ ...f, isCurrent: e.target.checked }))}
                disabled={busy}
              />
              Current Role (Present Tense)
            </label>
            {!jobForm.isCurrent ? (
              <div>
                <label className="label" htmlFor="gia-job-end">End Date</label>
                <input
                  id="gia-job-end"
                  className="input"
                  placeholder="e.g. Dec 2025"
                  value={jobForm.endDate}
                  onChange={(e) => setJobForm((f) => ({ ...f, endDate: e.target.value }))}
                  disabled={busy}
                />
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="gia-job-location">Location (Optional)</label>
                <input
                  id="gia-job-location"
                  className="input"
                  placeholder="e.g. Remote or Austin, TX"
                  value={jobForm.location}
                  onChange={(e) => setJobForm((f) => ({ ...f, location: e.target.value }))}
                  disabled={busy}
                />
              </div>
            )}
            <div>
              <label className="label" htmlFor="gia-posting-url">
                <Link2 size={11} style={{ verticalAlign: 'middle' }} /> Official Job Posting Link (Optional)
              </label>
              <input
                id="gia-posting-url"
                className="input"
                placeholder="Paste URL — or leave blank to auto-search company board"
                value={jobForm.postingUrl}
                onChange={(e) => setJobForm((f) => ({ ...f, postingUrl: e.target.value }))}
                disabled={busy}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="gia-job-tasks">
              General Info or Tasks You Feel Like Typing (Optional — Gia pulls the rest from the official posting!)
            </label>
            <textarea
              id="gia-job-tasks"
              className="textarea"
              rows={2}
              placeholder="e.g. Run weekly launch reviews across 5 teams and cut onboarding delays by 25%..."
              value={jobForm.userTasks}
              onChange={(e) => setJobForm((f) => ({ ...f, userTasks: e.target.value }))}
              disabled={busy}
            />
          </div>

          <div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setShowPastePosting((v) => !v)}
            >
              {showPastePosting ? 'Hide Pasted Job Posting Box' : '+ Paste Official Job Posting Text (Works Offline & for Login-Walled Links)'}
            </button>
            {showPastePosting && (
              <textarea
                aria-label="Paste official job posting description"
                className="textarea"
                rows={4}
                style={{ marginTop: 8 }}
                placeholder="Paste the Responsibilities / What You'll Do section from the official job posting here..."
                value={jobForm.postingText}
                onChange={(e) => setJobForm((f) => ({ ...f, postingText: e.target.value }))}
                disabled={busy}
              />
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              Pulled official-posting bullets appear as a checklist below so you can uncheck anything you did not do.
            </span>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || !jobForm.role.trim() || !jobForm.company.trim()}
            >
              <Sparkles size={14} /> {busy ? 'Pulling Official Posting & Updating...' : 'Add Job & Pull Official Bullets'}
            </button>
          </div>
        </form>
      )}

      {/* MODE 2: QUICK CHAT STARTER CHIPS + FREEFORM INPUT */}
      {mode === 'chat' && (
        <div className="stack" style={{ gap: 10 }}>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() =>
                setInput(
                  'Job title: Operations Manager, Company: Stripe, Start date: March 2024. I manage weekly launch reviews — pull the rest of the bullets from the official job posting.'
                )
              }
            >
              + Add Job + Pull Official Bullets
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCommand(input);
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="input"
              placeholder='Tell Gia: "Program Manager at Stripe starting Jan 2024, I run launch reviews — pull the rest from the posting" or paste a URL...'
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
              <Send size={14} /> {busy ? 'Updating...' : 'Tell Gia'}
            </button>
          </form>
        </div>
      )}

      {/* Live Editing Conversation & Interactive Bullet Checklist */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxHeight: 420,
          overflowY: 'auto',
          paddingRight: 4,
        }}
      >
        {messages.map((m) => {
          const liveRole = m.addedRole?.id
            ? (resume?.experience || []).find((r) => r.id === m.addedRole.id)
            : null;
          return (
            <div
              key={m.id}
              style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: m.role === 'user' ? '85%' : '98%',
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

              {/* Added Role Confirmation Card + Live Verification Checklist */}
              {m.addedRole && (
                <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 11, background: 'var(--green-bg)', border: '1px solid var(--green-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ fontSize: '0.85rem', color: 'var(--green-text)' }}>
                      {m.addedRole._labelOverride || `✓ Added to Master Profile: ${m.addedRole.role} · ${m.addedRole.company}`}
                    </strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className="badge badge-green">{m.addedRole.dates}</span>
                      {m.postingMeta?.found && (
                        <span className="badge badge-gold">
                          Official Posting Matched
                        </span>
                      )}
                      {m.postingMeta?.applyUrl && (
                        <a
                          href={sanitizeUrl(m.postingMeta.applyUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '0.72rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        >
                          Source <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>

                  {(m.addedRole.facts || []).length > 0 && (
                    <div className="stack" style={{ gap: 6, marginTop: 9 }}>
                      {m.addedRole.facts.map((f, fi) => {
                        const isChecked = liveRole
                          ? (liveRole.facts || []).some((lf) => lf.text === f.text)
                          : true;
                        const fromPosting = f.source === 'official_posting';
                        return (
                          <label
                            key={`${f.id}-${fi}`}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 8,
                              fontSize: '0.8rem',
                              color: isChecked ? 'var(--ink)' : 'var(--ink-muted)',
                              textDecoration: isChecked ? 'none' : 'line-through',
                              lineHeight: 1.45,
                              cursor: liveRole ? 'pointer' : 'default',
                            }}
                          >
                            {liveRole && (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleRoleBullet(m.addedRole.id, f)}
                                style={{ marginTop: 3 }}
                              />
                            )}
                            <span>
                              <span
                                className={`badge ${fromPosting ? 'badge-gold' : 'badge-green'}`}
                                style={{ marginRight: 6, fontSize: '0.66rem', padding: '1px 6px' }}
                              >
                                {fromPosting ? 'Official Posting' : 'Your Note'}
                              </span>
                              {f.text}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {/* Extra optional bullets pulled from the official posting */}
                  {liveRole && (m.extraPostingBullets || []).length > 0 && (
                    <div style={{ marginTop: 10, paddingTop: 9, borderTop: '1px dashed var(--green-border)' }}>
                      <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--ink-2)', marginBottom: 6 }}>
                        More bullets found on the official posting (click to add):
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {m.extraPostingBullets.map((bTxt, bi) => (
                          <button
                            key={bi}
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ justifyContent: 'flex-start', textAlign: 'left', fontSize: '0.76rem', whiteSpace: 'normal', height: 'auto', padding: '6px 10px' }}
                            onClick={() => handleAddExtraPostingBullet(m.id, m.addedRole.id, bTxt)}
                          >
                            <Plus size={12} style={{ flexShrink: 0 }} /> {bTxt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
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
          );
        })}
      </div>
    </section>
  );
}
