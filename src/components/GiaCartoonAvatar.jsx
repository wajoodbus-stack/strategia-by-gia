import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_ASSET_PATHS } from '../brand/brandSystem.js';

// Interactive 3D Pixar-Style Gia Video-Like Avatar Rig
// - Dual Camera Framing:
//   * Full-Body 5'10" Standing Presence when idle/greeting/celebrating (with lifelike arm gestures,
//     relaxed posture shifts, gentle breathing sway, and organic blinking even when audio is muted!)
//   * Smooth Cinematic Camera Zoom-In to Close-Up 3D Portrait when directly talking or thinking,
//     with real sound-matched phoneme-to-viseme mouth movements (Ah/Eh, Oh/Oo, M/B/P) synchronized
//     to SpeechSynthesisUtterance.onboundary when voice is ON AND timed phoneme playback when muted.
// - Interactive 3D mouse/touch perspective tilt + soft studio rim lighting + tap reassurance wave.
// - Also supports custom Google Flow looping videos (.webm/.mp4) uploaded in /admin.

const CLOSEUP_SIZE_MAP = {
  xs: { w: 48, h: 48, round: true },
  sm: { w: 66, h: 66, round: true },
  md: { w: 108, h: 108, round: true },
  lg: { w: 176, h: 196, round: false },
  hero: { w: 236, h: 278, round: false },
  stage: { w: 250, h: 325, round: false },
};

const FULLBODY_SIZE_MAP = {
  lg: { w: 186, h: 272 },
  hero: { w: 236, h: 332 },
  stage: { w: 250, h: 356 },
};

const REASSURANCE_QUIPS = [
  'Breathe easy. I will carry the busywork.',
  'One calm step at a time. You are more qualified than you feel right now.',
  'Ask me anything about career shifts, AI, or your next chapter.',
  'Zero robotic buzzwords — 100% your real accomplishments.',
];

// Converts a spoken word or phrase into a sequence of realistic viseme mouth keys:
// 'visemeA' (open Ah/Eh/I), 'visemeO' (rounded Oh/Oo/W), 'visemeM' (closed M/B/P/F/V), 'idle' (breath)
export function textToVisemeSequence(text = '') {
  const clean = String(text || '').toLowerCase().trim();
  if (!clean) return ['visemeA', 'visemeM', 'visemeO', 'visemeA', 'idle'];

  const seq = [];
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const pair = clean.slice(i, i + 2);
    if (/[.,!?;:]/.test(ch)) {
      seq.push('idle');
    } else if (ch === ' ') {
      if (seq[seq.length - 1] !== 'idle') seq.push('visemeM');
    } else if (/^(oo|ou|ow|oh|qu|wo|wh)$/.test(pair) || /[ouw]/.test(ch)) {
      if (seq[seq.length - 1] !== 'visemeO') seq.push('visemeO');
      if (pair.length === 2 && /^(oo|ou|ow|oh)$/.test(pair)) i += 1;
    } else if (/[mbpfv]/.test(ch)) {
      if (seq[seq.length - 1] !== 'visemeM') seq.push('visemeM');
    } else if (/[aeiy]/.test(ch)) {
      if (seq[seq.length - 1] !== 'visemeA') seq.push('visemeA');
    }
    if (seq.length >= 160) break;
  }
  return seq.length ? seq : ['visemeA', 'visemeO', 'visemeM', 'visemeA'];
}

export default function GiaCartoonAvatar({
  state = 'idle', // 'idle' | 'thinking' | 'talking' | 'celebrating'
  isSpeaking = false,
  speakingText = '',
  liveWord = '',
  framing = 'auto', // 'auto' (full-body idle -> smooth close-up when talking) | 'fullbody' | 'closeup'
  size = 'md',
  customAssets = null,
  showBadge = false,
  interactive = true,
  allowCameraToggle = false,
  caption = '',
  className = '',
  onClick = null,
}) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [idlePoseIdx, setIdlePoseIdx] = useState(0); // 0 = relaxed idle, 1 = warm wave, 2 = calm listening
  const [activeViseme, setActiveViseme] = useState('visemeA');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30 });
  const [tapQuip, setTapQuip] = useState('');
  const [tapWaveActive, setTapWaveActive] = useState(false);
  const [cameraOverride, setCameraOverride] = useState(null); // null | 'fullbody' | 'closeup'
  const stageRef = useRef(null);
  const quipIdxRef = useRef(0);
  const tapTimerRef = useRef(null);

  const assets = useMemo(
    () => ({
      idle: customAssets?.idle || AVATAR_ASSET_PATHS.idle,
      idle2: customAssets?.idle2 || AVATAR_ASSET_PATHS.idle2,
      idle3: customAssets?.idle3 || AVATAR_ASSET_PATHS.idle3,
      blink: customAssets?.blink || AVATAR_ASSET_PATHS.blink,
      visemeA: customAssets?.visemeA || customAssets?.talking1 || AVATAR_ASSET_PATHS.visemeA,
      visemeO: customAssets?.visemeO || customAssets?.talking2 || AVATAR_ASSET_PATHS.visemeO,
      visemeM: customAssets?.visemeM || AVATAR_ASSET_PATHS.visemeM,
      thinking: customAssets?.thinking || AVATAR_ASSET_PATHS.thinking,
      celebrating: customAssets?.celebrating || AVATAR_ASSET_PATHS.celebrating,
      fullbodyIdle: customAssets?.fullbodyIdle || AVATAR_ASSET_PATHS.fullbodyIdle,
      fullbodyWave: customAssets?.fullbodyWave || AVATAR_ASSET_PATHS.fullbodyWave,
      fullbodyListen: customAssets?.fullbodyListen || AVATAR_ASSET_PATHS.fullbodyListen,
      fullbodyBlink: customAssets?.fullbodyBlink || AVATAR_ASSET_PATHS.fullbodyBlink,
      fullbodyCelebrating: customAssets?.fullbodyCelebrating || AVATAR_ASSET_PATHS.fullbodyCelebrating,
      idleVideo: customAssets?.idleVideo || '',
      talkingVideo: customAssets?.talkingVideo || '',
    }),
    [customAssets]
  );

  // Preload all 14 3D sprite PNGs once so every cross-fade, blink, gesture & viseme is instant
  useEffect(() => {
    const urls = [
      assets.idle,
      assets.idle2,
      assets.idle3,
      assets.blink,
      assets.visemeA,
      assets.visemeO,
      assets.visemeM,
      assets.thinking,
      assets.celebrating,
      assets.fullbodyIdle,
      assets.fullbodyWave,
      assets.fullbodyListen,
      assets.fullbodyBlink,
      assets.fullbodyCelebrating,
    ];
    urls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
    });
  }, [assets]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const activelyTalking = isSpeaking || state === 'talking';
  const supportsFullBody = size === 'lg' || size === 'hero' || size === 'stage';

  // Camera director:
  // - Full-body standing when idle/celebrating on large/hero/stage views
  // - Smooth cinematic zoom-in to Close-Up portrait whenever Gia is directly talking or thinking!
  const effectiveFraming = useMemo(() => {
    if (!supportsFullBody) return 'closeup';
    if (cameraOverride) return cameraOverride;
    if (framing === 'fullbody') return activelyTalking ? 'closeup' : 'fullbody';
    if (framing === 'closeup') return 'closeup';
    // 'auto': full-body standing for idle & celebrating; close-up for direct talking & thinking
    return activelyTalking || state === 'thinking' ? 'closeup' : 'fullbody';
  }, [supportsFullBody, cameraOverride, framing, activelyTalking, state]);

  const dims = useMemo(() => {
    if (typeof size === 'number') return { w: size, h: size, round: true };
    if (effectiveFraming === 'fullbody' && FULLBODY_SIZE_MAP[size]) {
      return { ...FULLBODY_SIZE_MAP[size], round: false };
    }
    return CLOSEUP_SIZE_MAP[size] || CLOSEUP_SIZE_MAP.md;
  }, [size, effectiveFraming]);

  // Natural organic eye-blinking every ~3.2s
  useEffect(() => {
    if (state === 'thinking' || state === 'celebrating') {
      setIsBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 145);
    }, 3250);
    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimeout);
    };
  }, [state]);

  // Lifelike natural human idle body/arm movements even when audio is muted!
  // Gently transitions: relaxed standing -> warm reassuring hand gesture -> attentive folded hands
  useEffect(() => {
    if (activelyTalking || state === 'thinking' || state === 'celebrating') {
      setIdlePoseIdx(0);
      return undefined;
    }
    const sequence = [0, 1, 0, 2, 0, 2, 1];
    let step = 0;
    const timer = setInterval(() => {
      step = (step + 1) % sequence.length;
      setIdlePoseIdx(sequence[step]);
    }, 4400);
    return () => clearInterval(timer);
  }, [activelyTalking, state]);

  // Sound-matched phoneme-to-viseme lip-sync:
  // 1) If liveWord updates via SpeechSynthesisUtterance.onboundary, immediately sync mouth to that word's phonemes
  // 2) Otherwise drive smooth syllable-timed viseme sequence from speakingText (works identically when muted!)
  useEffect(() => {
    if (!activelyTalking) {
      setActiveViseme('idle');
      return undefined;
    }
    const sourceText = liveWord || speakingText || 'Take a calm breath, let us map your best career move together.';
    const visemes = textToVisemeSequence(sourceText);
    let idx = 0;
    setActiveViseme(visemes[0] || 'visemeA');
    const stepMs = liveWord ? 95 : 118;
    const timer = setInterval(() => {
      idx = (idx + 1) % visemes.length;
      setActiveViseme(visemes[idx]);
    }, stepMs);
    return () => clearInterval(timer);
  }, [activelyTalking, liveWord, speakingText]);

  // Determine active layer key for smooth cross-fade rendering
  const activeLayerKey = useMemo(() => {
    if (effectiveFraming === 'fullbody') {
      if (state === 'celebrating') return 'fullbodyCelebrating';
      if (tapWaveActive) return 'fullbodyWave';
      if (idlePoseIdx === 1) return 'fullbodyWave';
      if (idlePoseIdx === 2) return 'fullbodyListen';
      return isBlinking ? 'fullbodyBlink' : 'fullbodyIdle';
    }
    // Close-up framing (direct talking, thinking, compact portraits)
    if (state === 'thinking') return 'thinking';
    if (state === 'celebrating') return 'celebrating';
    if (activelyTalking) {
      if (activeViseme === 'visemeA') return 'visemeA';
      if (activeViseme === 'visemeO') return 'visemeO';
      if (activeViseme === 'visemeM') return 'visemeM';
      return isBlinking ? 'blink' : 'idle';
    }
    if (tapWaveActive) return 'idle2';
    if (idlePoseIdx === 1) return 'idle2';
    if (idlePoseIdx === 2) return 'idle3';
    return isBlinking ? 'blink' : 'idle';
  }, [effectiveFraming, state, activelyTalking, activeViseme, tapWaveActive, idlePoseIdx, isBlinking]);

  const activeVideo = activelyTalking
    ? assets.talkingVideo || assets.idleVideo
    : state === 'idle'
      ? assets.idleVideo
      : '';

  const handlePointerMove = (e) => {
    if (!interactive || !stageRef.current || dims.round) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 10;
    const rx = (0.5 - y) * 7;
    setTilt({
      rx: Math.max(-7, Math.min(7, rx)),
      ry: Math.max(-9, Math.min(9, ry)),
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 });
  };

  const handleStageTap = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (!interactive || dims.round) return;
    setTapWaveActive(true);
    const nextQuip = REASSURANCE_QUIPS[quipIdxRef.current % REASSURANCE_QUIPS.length];
    quipIdxRef.current += 1;
    setTapQuip(nextQuip);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      setTapWaveActive(false);
      setTapQuip('');
    }, 3200);
  };

  const stateLabel =
    state === 'thinking'
      ? 'Gia is thinking...'
      : state === 'celebrating'
        ? 'Strong Match!'
        : activelyTalking
          ? 'Gia is speaking (Close-Up)'
          : effectiveFraming === 'fullbody'
            ? 'Gia · Standing by with you'
            : 'Gia · Career Strategist';

  const ringColor =
    state === 'celebrating'
      ? 'rgba(45, 106, 79, 0.34)'
      : state === 'thinking'
        ? 'rgba(200, 155, 84, 0.45)'
        : activelyTalking
          ? 'rgba(143, 61, 86, 0.42)'
          : 'rgba(143, 61, 86, 0.18)';

  // Layers rendered simultaneously with cross-fade opacity for zero-flicker 60fps video feel
  const visibleLayers = effectiveFraming === 'fullbody'
    ? [
        ['fullbodyIdle', assets.fullbodyIdle],
        ['fullbodyBlink', assets.fullbodyBlink],
        ['fullbodyWave', assets.fullbodyWave],
        ['fullbodyListen', assets.fullbodyListen],
        ['fullbodyCelebrating', assets.fullbodyCelebrating],
      ]
    : [
        ['idle', assets.idle],
        ['blink', assets.blink],
        ['idle2', assets.idle2],
        ['idle3', assets.idle3],
        ['visemeA', assets.visemeA],
        ['visemeO', assets.visemeO],
        ['visemeM', assets.visemeM],
        ['thinking', assets.thinking],
        ['celebrating', assets.celebrating],
      ];

  const isClickable = Boolean(onClick || (interactive && !dims.round));

  return (
    <div
      className={`gia-avatar-wrap ${className}`}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
        position: 'relative',
      }}
    >
      {/* Interactive 3D Stage */}
      <div
        ref={stageRef}
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        aria-label={isClickable ? 'Interact with 3D Gia Career Strategist' : undefined}
        onClick={isClickable ? handleStageTap : undefined}
        onKeyDown={
          isClickable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleStageTap();
                }
              }
            : undefined
        }
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`gia-avatar-stage ${activelyTalking ? 'gia-speaking' : ''} ${state === 'thinking' ? 'gia-thinking' : ''} ${state === 'celebrating' ? 'gia-celebrating' : ''} ${effectiveFraming === 'fullbody' ? 'gia-stage-fullbody' : 'gia-stage-closeup'}`}
        style={{
          position: 'relative',
          width: dims.w,
          height: dims.h,
          borderRadius: dims.round ? '50%' : 24,
          background: dims.round
            ? 'radial-gradient(circle at 50% 30%, #FFFDFB 0%, #F7EFEA 62%, #EFE2DC 100%)'
            : 'linear-gradient(165deg, #FFFDFB 0%, #F7F1EB 52%, #EFE5DC 100%)',
          boxShadow: dims.round
            ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${ringColor}, 0 10px 24px rgba(28, 36, 33, 0.12)`
            : `0 0 0 1px rgba(200, 155, 84, 0.35), 0 18px 40px rgba(28, 36, 33, 0.10), inset 0 1px 0 rgba(255,255,255,0.9)`,
          overflow: 'hidden',
          cursor: isClickable ? 'pointer' : 'default',
          transform: dims.round
            ? undefined
            : `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'width 0.35s ease, height 0.35s ease, transform 0.22s ease-out, box-shadow 0.3s ease',
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Dynamic Studio Ambient Backdrop Glow Behind 3D Gia */}
        {!dims.round && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 255, 255, 0.85) 0%, rgba(200, 155, 84, 0.14) 45%, transparent 74%)`,
              pointerEvents: 'none',
              zIndex: 1,
              transition: 'background 0.2s ease',
            }}
          />
        )}

        {/* Warm Sanctuary Floor Shadow for Full-Body 5'10" Grounding */}
        {effectiveFraming === 'fullbody' && !dims.round && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: '52%',
              height: 14,
              borderRadius: '50%',
              background: 'radial-gradient(ellipse at center, rgba(28, 36, 33, 0.20) 0%, rgba(28, 36, 33, 0) 72%)',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        )}

        {/* Subtle Champagne-Gold Aura Ring when Speaking/Thinking/Celebrating */}
        <span
          aria-hidden="true"
          className={activelyTalking || state === 'thinking' || state === 'celebrating' ? 'gia-aura-pulse' : ''}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: dims.round ? '50%' : 24,
            border: `1.5px solid ${activelyTalking ? 'rgba(143, 61, 86, 0.42)' : 'rgba(200, 155, 84, 0.38)'}`,
            pointerEvents: 'none',
            zIndex: 5,
          }}
        />

        {activeVideo ? (
          <video
            src={activeVideo}
            autoPlay
            loop
            muted
            playsInline
            style={{
              position: 'relative',
              zIndex: 3,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 12%',
              display: 'block',
            }}
          />
        ) : (
          <div
            className={
              activelyTalking
                ? 'gia-closeup-talk-motion'
                : effectiveFraming === 'fullbody'
                  ? 'gia-fullbody-breathe'
                  : 'gia-sprite-float'
            }
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              zIndex: 3,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          >
            {visibleLayers.map(([key, src]) => {
              const isVisible = key === activeLayerKey;
              return (
                <img
                  key={key}
                  src={src}
                  alt={isVisible ? '3D Interactive Gia, StrateGia Career Strategist' : ''}
                  aria-hidden={!isVisible}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: effectiveFraming === 'fullbody' ? '100%' : '106%',
                    height: effectiveFraming === 'fullbody' ? '100%' : '106%',
                    left: effectiveFraming === 'fullbody' ? '0' : '-3%',
                    top: effectiveFraming === 'fullbody' ? '0' : '1%',
                    objectFit: 'contain',
                    objectPosition: effectiveFraming === 'fullbody' ? 'center bottom' : 'center bottom',
                    opacity: isVisible ? 1 : 0,
                    transition: activelyTalking
                      ? 'opacity 0.065s linear'
                      : 'opacity 0.28s ease-in-out',
                    filter: 'drop-shadow(0 8px 14px rgba(28, 36, 33, 0.12))',
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Live Soundwave Indicator when Talking */}
        {activelyTalking && !dims.round && (
          <div
            aria-hidden="true"
            className="gia-sound-bars"
            style={{
              position: 'absolute',
              bottom: 10,
              right: 12,
              zIndex: 6,
              display: 'flex',
              alignItems: 'flex-end',
              gap: 3,
              padding: '5px 8px',
              borderRadius: 999,
              background: 'rgba(255, 253, 251, 0.9)',
              border: '1px solid rgba(143, 61, 86, 0.25)',
            }}
          >
            <span className="gia-bar gia-bar-1" />
            <span className="gia-bar gia-bar-2" />
            <span className="gia-bar gia-bar-3" />
          </div>
        )}

        {/* Floating Reassurance Micro-Bubble on Tap */}
        {tapQuip && !dims.round && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              right: 10,
              zIndex: 7,
              padding: '7px 10px',
              borderRadius: 12,
              background: 'rgba(28, 36, 33, 0.90)',
              color: '#FAF6F2',
              fontSize: '0.72rem',
              lineHeight: 1.35,
              textAlign: 'center',
              boxShadow: '0 8px 18px rgba(0,0,0,0.18)',
            }}
          >
            {tapQuip}
          </div>
        )}
      </div>

      {/* Status Badge & Optional Camera View Toggle */}
      {(showBadge || caption || (allowCameraToggle && supportsFullBody)) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {(showBadge || caption) && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: '0.72rem',
                fontWeight: 700,
                color: state === 'celebrating' ? '#2D6A4F' : '#8F3D56',
                background: state === 'celebrating' ? '#EDF6F1' : '#F8EEF2',
                border: `1px solid ${state === 'celebrating' ? '#C7E3D4' : '#E3CCD5'}`,
                padding: '3px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: state === 'celebrating' ? '#2D6A4F' : state === 'thinking' ? '#C89B54' : '#8F3D56',
                  display: 'inline-block',
                }}
              />
              {caption || stateLabel}
            </span>
          )}
          {allowCameraToggle && supportsFullBody && (
            <button
              type="button"
              onClick={() =>
                setCameraOverride((prev) =>
                  prev === 'closeup' ? 'fullbody' : prev === 'fullbody' ? null : 'closeup'
                )
              }
              style={{
                fontSize: '0.68rem',
                fontWeight: 600,
                color: 'var(--ink-2)',
                background: '#FFFFFF',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '3px 9px',
                cursor: 'pointer',
              }}
              title="Toggle between Full-Body Standing and Close-Up Portrait"
            >
              {effectiveFraming === 'fullbody' ? 'Zoom Close-Up' : 'Full-Body View'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
