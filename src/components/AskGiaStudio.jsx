import React, { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, ExternalLink, Globe, Send, Sparkles, Trash2, Volume2, VolumeX } from 'lucide-react';
import GiaCartoonAvatar from './GiaCartoonAvatar.jsx';
import { ASK_GIA_PRESETS, askGiaStrategist, getCareerAiResilience } from '../agents/laborEconomistAgent.js';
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
      text: `Welcome to the Strategy Studio, ${meta.firstName}! I have reviewed your ${meta.yearsLabel} track record in ${domain.label} (5-Year AI Resilience Baseline: ${resilience.resilienceScore}/100 · ${resilience.growthOutlook}). Pick any deep-dive question below or ask me anything about how AI is reshaping your field, career pivots, or a 90-day job-search plan.`,
      grounded: false,
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [giaState, setGiaState] = useState('idle'); // 'idle' | 'thinking' | 'talking' | 'celebrating'
  const [isSpeaking, setIsSpeaking] = useState(false);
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
    setGiaState('talking');
    setIsSpeaking(true);

    if (voiceEnabled && typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text || '').slice(0, 650));
        utter.rate = 1.02;
        utter.pitch = 1.04;
        utter.onend = () => {
          setIsSpeaking(false);
          setGiaState('idle');
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          setGiaState('idle');
        };
        window.speechSynthesis.speak(utter);
        return;
      } catch {}
    }

    // Visual lip-sync duration proportional to answer length (3.5s–7.5s)
    const duration = Math.min(7500, Math.max(3200, String(text || '').length * 16));
    speakTimerRef.current = setTimeout(() => {
      setIsSpeaking(false);
      setGiaState('idle');
    }, duration);
  };

  const handleAsk = async (promptText) => {
    const clean = String(promptText || input || '').trim();
    if (!clean || busy) return;

    // Enforce $0 daily free quota (unless user unlocked BYOK unlimited mode)
    if (apiKey && onCheckConsumeCredit) {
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
        <div className="explain-kicker">Tab 2 · What Happens Here</div>
        <p className="explain-text">
          Meet <strong>Animated Cartoon Gia</strong>, your macro-economic career strategist and future-of-work studio. Powered by Gemini with <strong>live Google Search Grounding</strong> when available, every answer is anchored to your verified resume ({domain.label}), showing what AI automates vs. what makes your skills irreplaceable over the next 5 years—plus saveable 5-Year Roadmaps &amp; 90-Day Action Plans.
        </p>
      </div>

      <section className="card" style={{ background: 'linear-gradient(135deg, #FFFFFF 0%, #FDF7F9 60%, #FBF4E7 100%)' }}>
        <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
          <GiaCartoonAvatar
            state={giaState}
            isSpeaking={isSpeaking}
            size="hero"
            customAssets={customAvatarAssets}
            showBadge
          />
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
              <span className="badge badge-rose">
                <Sparkles size={12} /> Ask Gia · Future-of-Work Studio
              </span>
              <span className="badge badge-gold">
                5-Yr AI Resilience: {resilience.resilienceScore}/100 · {resilience.growthOutlook}
              </span>
              <button
                type="button"
                className={`btn btn-sm ${voiceEnabled ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next && typeof window !== 'undefined' && window.speechSynthesis) {
                    window.speechSynthesis.cancel();
                  }
                }}
              >
                {voiceEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                {voiceEnabled ? 'Voice Coach On' : 'Enable Voice Coach'}
              </button>
            </div>
            <h2 style={{ fontSize: '1.52rem', fontFamily: 'var(--font-display)' }}>
              Plan Your Next 5 Years with Calm Clarity, {meta.firstName}
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.55 }}>
              <strong>Your Human Moat:</strong> {resilience.humanMoat}
            </p>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h3 style={{ fontSize: '1.08rem' }}>Live Coaching Conversation</h3>
            {busy && <span className="badge badge-gold">Gia is researching 2026+ trends...</span>}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              maxHeight: 460,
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
                  padding: '13px 15px',
                  borderRadius: 14,
                  background: m.role === 'user' ? 'var(--accent)' : 'var(--surface-tint)',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--ink)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.85 }}>
                    {m.role === 'user' ? meta.firstName : `Gia · ${m.mode || 'Career Strategist'}`}
                  </span>
                  {m.grounded && (
                    <span className="badge badge-green" style={{ fontSize: '0.66rem', padding: '1px 7px' }}>
                      <Globe size={10} /> Live Web Grounded
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.86rem', lineHeight: 1.58, whiteSpace: 'pre-line' }}>{m.text}</div>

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
                      marginTop: 10,
                      padding: '11px 13px',
                      borderRadius: 11,
                      background: '#FFFFFF',
                      border: '1px solid var(--gold-border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div>
                        <span className="badge badge-gold">{m.strategyCard.type}</span>
                        <strong style={{ display: 'block', fontSize: '0.88rem', marginTop: 4 }}>{m.strategyCard.title}</strong>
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
                        <div key={idx} style={{ fontSize: '0.8rem', lineHeight: 1.45, color: 'var(--ink-2)' }}>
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
              placeholder="Ask Gia about 2026 hiring trends, salary upside, AI skills, or a career pivot..."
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
            <h3 style={{ fontSize: '1.08rem', marginTop: 6 }}>Your 5-Year Roadmaps &amp; 90-Day Plans</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-2)', marginTop: 3 }}>
              Save any roadmap Gia generates so you can revisit it across sessions inside your private workspace.
            </p>
          </div>

          {savedCards.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 12, border: '1.5px dashed var(--border-strong)', background: 'var(--surface-tint)', fontSize: '0.82rem', color: 'var(--ink-2)' }}>
              Click any 1-click prompt above (such as <strong>"Build my 5-Year Future-Proof Roadmap"</strong>) and hit <strong>Save Card</strong> to pin it here.
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {savedCards.map((c) => (
                <article
                  key={c.id}
                  style={{
                    padding: '13px 15px',
                    borderRadius: 12,
                    background: 'var(--surface-tint)',
                    border: '1px solid var(--border-strong)',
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
                      <div key={idx} style={{ fontSize: '0.79rem', color: 'var(--ink-2)', lineHeight: 1.45 }}>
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
