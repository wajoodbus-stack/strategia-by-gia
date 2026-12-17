import React, { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, ExternalLink, Globe, Send, ShieldCheck, Sparkles, Trash2, Volume2, VolumeX } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import {
  ASK_GIA_PRESETS,
  askGiaStrategist,
  getCareerAiResilience,
  isCareerRelatedQuestion,
} from '../agents/laborEconomistAgent.js';
import { getProfileMeta, detectPrimaryDomain } from '../jobEngine.js';
import { sanitizeUrl } from '../urlUtils.js';

export default function AskGiaStudio({
  resume,
  savedCards = [],
  onSaveCard,
  onDeleteCard,
  apiKey,
  model,
  uid,
  customAvatarAssets,
  onCheckConsumeCredit,
  onTriggerQuotaModal,
  notify,
}) {
  const meta = getProfileMeta(resume);
  const domain = detectPrimaryDomain(resume);
  const resilience = getCareerAiResilience(domain.primary, meta.primaryRole);

  const [messages, setMessages] = useState(() => [
    {
      id: 'gia-welcome',
      role: 'gia',
      text: `Take a breath, ${meta.firstName}. You can ask me general career questions ("what other careers should I consider if AI automates parts of my work?") OR personalized questions anchored to your ${meta.yearsLabel} in ${domain.label} (5-Year AI Resilience: ${resilience.resilienceScore}/100). I stay strictly focused on careers so your headspace stays calm and clear.`,
      grounded: false,
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle'); // 'idle' | 'thinking' | 'talking' | 'celebrating'
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingText, setSpeakingText] = useState('');
  const [liveWord, setLiveWord] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const speakTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakWithLipSync = (text) => {
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
    const cleanText = String(text || '');
    setSpeakingText(cleanText);
    setLiveWord('');
    setGiaState('talking');
    setIsSpeaking(true);

    if (voiceEnabled && typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
        const snippet = cleanText.slice(0, 720);
        const utter = new SpeechSynthesisUtterance(snippet);
        utter.rate = 1.01;
        utter.pitch = 1.03;

        // Real-time word boundary sync drives 3D Gia's viseme mouth shapes to match spoken sounds!
        utter.onboundary = (event) => {
          if (typeof event.charIndex === 'number') {
            const rest = snippet.slice(event.charIndex);
            const word = rest.split(/\s+/)[0] || '';
            if (word) setLiveWord(word);
          }
        };
        utter.onend = () => {
          setIsSpeaking(false);
          setLiveWord('');
          setGiaState('idle');
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          setLiveWord('');
          setGiaState('idle');
        };
        window.speechSynthesis.speak(utter);
        return;
      } catch {}
    }

    // Even with audio muted, 3D Gia zooms into close-up and lip-syncs naturally to the exact words,
    // then glides smoothly back to her 5'10" full-body standing gestures!
    const duration = Math.min(8200, Math.max(3600, cleanText.length * 18));
    speakTimerRef.current = setTimeout(() => {
      setIsSpeaking(false);
      setLiveWord('');
      setGiaState('idle');
    }, duration);
  };

  const handleAsk = async (promptText) => {
    const clean = String(promptText || input || '').trim();
    if (!clean || busy) return;

    const careerAllowed = isCareerRelatedQuestion(clean);

    // Only consume a daily free credit when the question is career-related (off-topic queries cost $0 credits!)
    if (careerAllowed && apiKey && onCheckConsumeCredit) {
      const ok = onCheckConsumeCredit('Ask Gia Career Strategist');
      if (!ok) {
        if (onTriggerQuotaModal) onTriggerQuotaModal();
        return;
      }
    }

    setInput('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const nextHist = [...messages, userMsg];
    setMessages(nextHist);
    setBusy(true);
    setGiaState('thinking');
    setIsSpeaking(false);

    try {
      const res = await askGiaStrategist({
        question: clean,
        resume,
        history: nextHist,
        apiKey,
        model,
        uid,
      });

      const giaMsg = {
        id: `g-${Date.now()}`,
        role: 'gia',
        text: res.reply,
        mode: res.mode,
        grounded: res.grounded,
        blockedOffTopic: Boolean(res.blockedOffTopic),
        sources: res.groundingSources || [],
        strategyCard: res.strategyCard || null,
      };
      setMessages((prev) => [...prev, giaMsg]);
      speakWithLipSync(res.reply);
    } catch (err) {
      if (err?.code === 'DAILY_QUOTA_EXCEEDED' && onTriggerQuotaModal) {
        onTriggerQuotaModal();
      } else {
        notify?.(`Ask Gia encountered an error: ${err?.message || 'try again'}`);
      }
      setGiaState('idle');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="explain-box">
        <div className="explain-kicker">Step 2 · Calm Career Clarity</div>
        <p className="explain-text">
          Ask <strong>3D Gia</strong> any career question — whether it is a broad question like <em>"What other careers should I consider transitioning to if AI automates parts of my work?"</em> or a tailored roadmap grounded in your verified resume ({domain.label}). When standing by, Gia stays naturally animated in full-body view even with audio muted; when answering, she zooms into close-up with sound-synced lip movement.
        </p>
      </div>

      <section
        className="card"
        style={{
          background: 'linear-gradient(145deg, #FFFFFF 0%, #FAF5F0 58%, #F6ECEF 100%)',
          padding: '24px 26px',
        }}
      >
        <div style={{ display: 'flex', gap: 26, alignItems: 'center', flexWrap: 'wrap' }}>
          <GiaCartoonAvatar
            state={giaState}
            isSpeaking={isSpeaking}
            speakingText={speakingText}
            liveWord={liveWord}
            framing="auto"
            size="stage"
            customAssets={customAvatarAssets}
            showBadge
            allowCameraToggle
          />
          <div style={{ flex: '1 1 330px', minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
              <span className="badge badge-rose">
                <Sparkles size={12} /> Ask Gia · Interactive 3D Coach
              </span>
              <span className="badge badge-green">
                <ShieldCheck size={12} /> Strictly Career-Focused
              </span>
              <span className="badge badge-gold">
                5-Yr AI Resilience: {resilience.resilienceScore}/100
              </span>
            </div>
            <h2 style={{ fontSize: '1.62rem', fontFamily: 'var(--font-display)', lineHeight: 1.2 }}>
              Breathe easy, {meta.firstName}. Ask any career question.
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-2)', marginTop: 8, lineHeight: 1.6 }}>
              General career transitions, AI-proofing, layoffs, salary advice, or burnout-friendly plans.{' '}
              <strong>Your Human Moat:</strong> {resilience.humanMoat}
            </p>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
              <button
                type="button"
                className={`btn btn-sm ${voiceEnabled ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next && typeof window !== 'undefined' && window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                    setIsSpeaking(false);
                    setLiveWord('');
                    setGiaState('idle');
                  }
                }}
              >
                {voiceEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                {voiceEnabled ? 'Voice Audio On (Live Lip-Sync)' : 'Audio Muted (Visual Lip-Sync Active)'}
              </button>
              <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Move cursor over or tap 3D Gia to interact
              </span>
            </div>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 14 }}>
              {ASK_GIA_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  className="btn btn-soft btn-sm"
                  style={{ textAlign: 'left' }}
                  onClick={() => handleAsk(p.prompt)}
                >
                  <Sparkles size={12} /> {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)' }}>
        {/* Live Coaching Chat Stream */}
        <section className="card stack">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1.1rem' }}>Live Career Conversation</h3>
            <span className="badge badge-gold">
              {busy ? 'Gia is researching 2026+ career shifts...' : 'General & Resume Career Q&A'}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              maxHeight: 470,
              overflowY: 'auto',
              paddingRight: 4,
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: m.role === 'user' ? '82%' : '96%',
                  padding: '14px 16px',
                  borderRadius: 16,
                  background: m.role === 'user' ? 'var(--accent)' : m.blockedOffTopic ? 'var(--gold-soft)' : 'var(--surface-tint)',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--ink)',
                  border: m.role === 'user' ? 'none' : `1px solid ${m.blockedOffTopic ? 'var(--gold-border)' : 'var(--border)'}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.85 }}>
                    {m.role === 'user' ? meta.firstName : `Gia · ${m.mode || 'Career Strategist'}`}
                  </span>
                  {m.grounded && (
                    <span className="badge badge-green" style={{ fontSize: '0.66rem', padding: '1px 7px' }}>
                      <Globe size={10} /> Live Web Grounded
                    </span>
                  )}
                  {m.blockedOffTopic && (
                    <span className="badge badge-gold" style={{ fontSize: '0.66rem', padding: '1px 7px' }}>
                      Career-Only Scope · 0 Credits Used
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.87rem', lineHeight: 1.62, whiteSpace: 'pre-line' }}>{m.text}</div>

                {m.sources?.length > 0 && (
                  <div style={{ marginTop: 9, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {m.sources.map((s, idx) => (
                      <a
                        key={idx}
                        href={sanitizeUrl(s.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="chip"
                        style={{ textDecoration: 'none', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        {String(s.title).slice(0, 36)} <ExternalLink size={10} />
                      </a>
                    ))}
                  </div>
                )}

                {m.strategyCard && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: '#FFFFFF',
                      border: '1px solid var(--gold-border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div>
                        <span className="badge badge-gold">{m.strategyCard.type}</span>
                        <strong style={{ display: 'block', fontSize: '0.89rem', marginTop: 4 }}>{m.strategyCard.title}</strong>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onSaveCard?.(m.strategyCard);
                          notify?.(`Saved "${m.strategyCard.title}" to your Strategy Shelf.`);
                        }}
                      >
                        <BookmarkCheck size={13} /> Save Card
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {(m.strategyCard.milestones || []).map((ms, idx) => (
                        <div key={idx} style={{ fontSize: '0.81rem', lineHeight: 1.48, color: 'var(--ink-2)' }}>
                          <strong style={{ color: 'var(--ink)' }}>{ms.phase}:</strong> {ms.focus}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(input);
            }}
            style={{ display: 'flex', gap: 8 }}
          >
            <input
              className="input"
              placeholder='Ask any career question (e.g., "What careers should I transition to if AI automates my role?")...'
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
              <Send size={14} /> Ask Gia
            </button>
          </form>
        </section>

        {/* Saveable 5-Year Roadmaps & 90-Day Strategy Cards Shelf */}
        <section className="card stack">
          <div>
            <span className="badge badge-gold">Saved Strategy Shelf ({savedCards.length})</span>
            <h3 style={{ fontSize: '1.1rem', marginTop: 6 }}>Your Roadmaps &amp; Calm Plans</h3>
            <p style={{ fontSize: '0.81rem', color: 'var(--ink-2)', marginTop: 3 }}>
              Pin any career transition map or low-stress weekly plan Gia creates so you never have to rethink it on a tired day.
            </p>
          </div>

          {savedCards.length === 0 ? (
            <div style={{ padding: 18, borderRadius: 14, border: '1.5px dashed var(--border-strong)', background: 'var(--surface-tint)', fontSize: '0.83rem', color: 'var(--ink-2)', lineHeight: 1.55 }}>
              Try clicking <strong>"What careers should I transition to if AI changes my role?"</strong> or ask your own career question, then hit <strong>Save Card</strong> to pin it here.
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {savedCards.map((c) => (
                <article
                  key={c.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 14,
                    background: 'var(--surface-tint)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="badge badge-gold">{c.type}</span>
                        <span className="badge badge-green">AI Resilience {c.aiResilienceScore}/100</span>
                      </div>
                      <strong style={{ display: 'block', fontSize: '0.9rem', marginTop: 6 }}>{c.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      aria-label="Delete saved strategy card"
                      onClick={() => onDeleteCard?.(c.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                    {(c.milestones || []).map((ms, idx) => (
                      <div key={idx} style={{ fontSize: '0.8rem', color: 'var(--ink-2)', lineHeight: 1.48 }}>
                        <strong style={{ color: 'var(--ink)' }}>{ms.phase}:</strong> {ms.focus}
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
