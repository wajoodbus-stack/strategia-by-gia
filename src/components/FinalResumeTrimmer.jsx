import React, { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Scissors, Send, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import {
  buildPacketRemovalAdvice,
  buildPacketTrimPlan,
  estimateResumePageCount,
  executePacketSectionHide,
} from '../agents/giaResumeEditorAgent.js';

export default function FinalResumeTrimmer({
  resume,
  packet,
  job,
  onApplyPacketChange,
  onRestorePacket,
  canRestore,
  customAvatarAssets,
  notify,
}) {
  const pageEst = estimateResumePageCount(resume, packet);
  const [input, setInput] = useState('');
  const [giaState, setGiaState] = useState('idle');
  const [messages, setMessages] = useState([]);

  // Reset conversation neatly when switching to a different tailored job
  useEffect(() => {
    setMessages([
      {
        id: `trim-welcome-${job?.id || 'default'}`,
        role: 'gia',
        text: `Trimming for ${job?.company || 'this role'}? Everything here changes ONLY this final resume — your Master Profile in Step 1 stays 100% untouched. Watch the live preview beside me update as we cut to 1 or 2 pages or hide a section!`,
      },
    ]);
  }, [job?.id, job?.company]);

  const handleCommand = (rawText) => {
    const clean = String(rawText || input || '').trim();
    if (!clean) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    const low = clean.toLowerCase();

    if (/\b(restore|undo|reset|bring back)\b/.test(low) && canRestore) {
      onRestorePacket?.();
      setMessages((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          role: 'gia',
          text: 'All restored! Every bullet and section from your full tailored version is back in the preview.',
        },
      ]);
      return;
    }

    if (/\b(remove|hide|drop|delete|omit|take off)\b/.test(low)) {
      const adv = buildPacketRemovalAdvice(clean, resume, packet);
      if (adv.intent === 'remove_section' && adv.pendingDeleteAction) {
        setMessages((prev) => [
          ...prev,
          {
            id: `g-${Date.now()}`,
            role: 'gia',
            text: adv.reply,
            advisory: {
              recommendation: adv.recommendation,
              target: adv.pendingDeleteAction,
              resolved: null,
            },
          },
        ]);
      } else {
        setMessages((prev) => [...prev, { id: `g-${Date.now()}`, role: 'gia', text: adv.reply }]);
      }
      setGiaState('talking');
      setTimeout(() => setGiaState('idle'), 2400);
      return;
    }

    if (/\b(1\s*page|one\s*page|2\s*pages?|two\s*pages?|cut|trim|shorten|shrink|condense|fit|tighten|too long)\b/.test(low)) {
      const targetPages = /\b(2|two)\s*pages?\b/.test(low) ? 2 : 1;
      const plan = buildPacketTrimPlan(targetPages, resume, packet);
      setMessages((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          role: 'gia',
          text: plan.reply,
          trimPlan: { ...plan, applied: false },
        },
      ]);
      setGiaState('talking');
      setTimeout(() => setGiaState('idle'), 2400);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `g-${Date.now()}`,
        role: 'gia',
        text: 'Try clicking a quick button above or telling me: "Cut this version to 1 page", "Cut to 2 pages", "Hide my Education section", or "Drop my oldest job for this role".',
      },
    ]);
  };

  const applyTrimPlan = (msgId, trimPlan) => {
    if (!trimPlan?.proposedPacket) return;
    const next = trimPlan.suggestCompactTemplate
      ? { ...trimPlan.proposedPacket, template: 'compact-onepage' }
      : trimPlan.proposedPacket;
    onApplyPacketChange(next);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, trimPlan: { ...m.trimPlan, applied: true } } : m)),
      {
        id: `g-applied-${Date.now()}`,
        role: 'gia',
        text: `Done! This ${job?.company || 'tailored'} version is now ~${trimPlan.afterEstimate.displayPages} (${trimPlan.afterEstimate.totalWords} words) in the live preview. Your Master Profile in Step 1 is completely untouched!`,
      },
    ]);
    setGiaState('celebrating');
    setTimeout(() => setGiaState('idle'), 2600);
    notify?.(`Trimmed ${job?.company || 'this'} resume to ~${trimPlan.afterEstimate.displayPages} (Master Profile unchanged).`);
  };

  const confirmHideSection = (msgId, target) => {
    const next = executePacketSectionHide(packet, target);
    onApplyPacketChange(next);
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, advisory: { ...m.advisory, resolved: 'hidden' } } : m)),
      {
        id: `g-hid-${Date.now()}`,
        role: 'gia',
        text: `Hidden ${target.label} on this version only — check the live preview! Click "Restore Full Version" anytime to bring it back.`,
      },
    ]);
    notify?.(`Hid ${target.label} on this application's resume only.`);
  };

  const keepSection = (msgId, target) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msgId ? { ...m, advisory: { ...m.advisory, resolved: 'kept' } } : m)),
      {
        id: `g-kept-${Date.now()}`,
        role: 'gia',
        text: `Smart call — keeping ${target.label} preserves your ATS strength.`,
      },
    ]);
  };

  const hiddenCount = Object.values(packet?.hiddenSections || {}).filter(Boolean).length;

  return (
    <aside
      className="card stack"
      style={{
        padding: 16,
        background: 'linear-gradient(155deg, #FFFFFF 0%, #FAF6F2 70%, #F8EEF2 100%)',
        borderColor: 'var(--border-strong)',
        position: 'sticky',
        top: 84,
      }}
    >
      <div style={{ display: 'flex', gap: 11, alignItems: 'center' }}>
        <GiaCartoonAvatar
          state={giaState}
          isSpeaking={giaState === 'talking'}
          framing="closeup"
          size="sm"
          customAssets={customAvatarAssets}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="badge badge-rose"><Scissors size={10} /> Page-Length Studio</span>
            <span className={`badge ${pageEst.estimatedPages <= 1.08 ? 'badge-green' : 'badge-gold'}`}>
              Est. {pageEst.displayPages}
            </span>
          </div>
          <h3 style={{ fontSize: '1.02rem', marginTop: 4 }}>Trim This Final Resume</h3>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-2)', marginTop: 1 }}>
            {pageEst.totalWords} words · {pageEst.totalBullets} bullets · Master Profile stays intact
          </div>
        </div>
      </div>

      {/* Quick Non-Destructive Trim Buttons */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => handleCommand('Cut this version down to 1 page')}
        >
          <Scissors size={12} /> Cut to 1 Page
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={() => handleCommand('Cut this version down to 2 pages')}
        >
          Fit 2 Pages
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => handleCommand('Hide my oldest job')}
        >
          <Trash2 size={11} /> Drop Oldest Role?
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => handleCommand('Hide Education section')}
        >
          Hide Education?
        </button>
        {(canRestore || hiddenCount > 0) && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              onRestorePacket?.();
              notify?.('Restored full tailored resume version.');
            }}
          >
            <RotateCcw size={11} /> Restore Full Version
          </button>
        )}
      </div>

      {/* Trim Conversation */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          maxHeight: 340,
          overflowY: 'auto',
          paddingRight: 2,
        }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: m.role === 'user' ? '86%' : '100%',
              padding: '10px 12px',
              borderRadius: 12,
              background: m.role === 'user' ? 'var(--accent)' : '#FFFFFF',
              color: m.role === 'user' ? '#FFFFFF' : 'var(--ink)',
              border: m.role === 'user' ? 'none' : '1px solid var(--border)',
              fontSize: '0.8rem',
              lineHeight: 1.5,
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 700, opacity: 0.78, marginBottom: 3 }}>
              {m.role === 'user' ? 'You' : 'Gia · Layout & Length Editor'}
            </div>
            <div style={{ whiteSpace: 'pre-line' }}>{m.text}</div>

            {m.trimPlan && (
              <div style={{ marginTop: 8, padding: '10px 11px', borderRadius: 10, background: 'var(--gold-soft)', border: '1px solid var(--gold-border)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--ink)', marginBottom: 6 }}>
                  {m.trimPlan.targetPages}-Page Plan: {m.trimPlan.currentEstimate.displayPages} → ~{m.trimPlan.afterEstimate.displayPages}
                </div>
                {m.trimPlan.cutSuggestions.length > 0 && (
                  <ul style={{ margin: '0 0 8px 16px', padding: 0, fontSize: '0.75rem', color: 'var(--ink-2)', lineHeight: 1.45 }}>
                    {m.trimPlan.cutSuggestions.map((c) => (
                      <li key={c.id}>
                        <strong style={{ color: 'var(--ink)' }}>{c.area}:</strong> {c.action}{' '}
                        <span className="badge badge-gold" style={{ fontSize: '0.64rem', padding: '1px 5px' }}>{c.saves}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {!m.trimPlan.applied && m.trimPlan.cutSuggestions.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => applyTrimPlan(m.id, m.trimPlan)}
                  >
                    <Sparkles size={12} /> Apply to This Resume Only
                  </button>
                ) : m.trimPlan.applied ? (
                  <span className="badge badge-green">✓ Applied to Live Preview</span>
                ) : null}
              </div>
            )}

            {m.advisory && (
              <div
                style={{
                  marginTop: 8,
                  padding: '10px 11px',
                  borderRadius: 10,
                  background: m.advisory.recommendation === 'keep' ? 'var(--amber-bg)' : 'var(--green-bg)',
                  border: `1px solid ${m.advisory.recommendation === 'keep' ? 'var(--amber-border)' : 'var(--green-border)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
                  {m.advisory.recommendation === 'keep' ? (
                    <ShieldAlert size={13} style={{ color: 'var(--amber-text)' }} />
                  ) : (
                    <CheckCircle2 size={13} style={{ color: 'var(--green-text)' }} />
                  )}
                  <strong style={{ fontSize: '0.76rem' }}>
                    {m.advisory.recommendation === 'keep' ? 'Gia Recommends Keeping' : 'Safe to Hide on This Version'}
                  </strong>
                </div>
                {m.advisory.resolved === null ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => confirmHideSection(m.id, m.advisory.target)}
                    >
                      Hide on This Resume
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => keepSection(m.id, m.advisory.target)}
                    >
                      Keep It
                    </button>
                  </div>
                ) : (
                  <span className={`badge ${m.advisory.resolved === 'hidden' ? 'badge-rose' : 'badge-green'}`}>
                    {m.advisory.resolved === 'hidden' ? '✓ Hidden on this version' : '✓ Kept'}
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
          handleCommand(input);
        }}
        style={{ display: 'flex', gap: 6 }}
      >
        <input
          className="input"
          style={{ fontSize: '0.82rem', padding: '8px 11px' }}
          placeholder='Ask Gia: "Cut to 1 page" or "Hide Summary"...'
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm" aria-label="Send trim request" disabled={!input.trim()}>
          <Send size={13} />
        </button>
      </form>
    </aside>
  );
}
