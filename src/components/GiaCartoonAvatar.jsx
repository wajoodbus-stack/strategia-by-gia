import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_ASSET_PATHS } from '../brand/brandSystem.js';

// Interactive 3D Pixar-Style Gia Video-Like Avatar Rig (Zero-Glitch Edition)
// - Stable Dual-Camera Viewport: BOTH Full-Body 5'10" & Close-Up Portrait layers stay mounted
//   and cross-fade smoothly (zero DOM unmount flicker, zero talking glitch!).
// - Interactive Dance Mode: Hovering or clicking over 3D Gia makes her break into a smooth,
//   joyful 5'10" full-body 3D dance groove with floating champagne sparkles & music notes!
// - Smooth Glitch-Free Speaking Mode: When directly coaching/talking, camera eases into her
//   close-up portrait with a calm, organic expression cadence (no jittery strobe frames!).
// - Natural Human Idle Movements Even When Muted: Gentle weight sway, waving, listening hands,
//   organic blinking every ~3.4s, and responsive 3D cursor/touch parallax depth tilt.

const CLOSEUP_SIZE_MAP = {
  xs: { w: 48, h: 48, round: true },
  sm: { w: 66, h: 66, round: true },
  md: { w: 108, h: 108, round: true },
  lg: { w: 186, h: 268, round: false },
  hero: { w: 236, h: 330, round: false },
  stage: { w: 252, h: 354, round: false },
};

const DANCE_QUIPS = [
  'Dance break! Let me carry the job search while you breathe.',
  'Look at you showing up today — you are already ahead.',
  'Shake off the stress! Your next great role is closer than you think.',
  'You rest your mind — I will sort the top employers for you.',
];

const DANCE_SEQUENCE = ['fullbodyDance1', 'fullbodyDance2', 'fullbodyCelebrating', 'fullbodyDance1', 'fullbodyDance2', 'fullbodyWave'];

export default function GiaCartoonAvatar({
  state = 'idle', // 'idle' | 'thinking' | 'talking' | 'celebrating'
  isSpeaking = false,
  framing = 'auto', // 'auto' | 'fullbody' | 'closeup'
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
  const [idlePoseIdx, setIdlePoseIdx] = useState(0); // 0 = relaxed, 1 = warm wave, 2 = calm listen
  const [talkBeat, setTalkBeat] = useState(0); // smooth glitch-free talking beat (0..3)
  const [isHovering, setIsHovering] = useState(false);
  const [isDancing, setIsDancing] = useState(false);
  const [danceStep, setDanceStep] = useState(0);
  const [danceQuip, setDanceQuip] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 28 });
  const [cameraOverride, setCameraOverride] = useState(null); // null | 'fullbody' | 'closeup'

  const stageRef = useRef(null);
  const danceTimerRef = useRef(null);
  const quipIdxRef = useRef(0);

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
      fullbodyDance1: customAssets?.fullbodyDance1 || AVATAR_ASSET_PATHS.fullbodyDance1,
      fullbodyDance2: customAssets?.fullbodyDance2 || AVATAR_ASSET_PATHS.fullbodyDance2,
      idleVideo: customAssets?.idleVideo || '',
      talkingVideo: customAssets?.talkingVideo || '',
    }),
    [customAssets]
  );

  // Preload all 16 3D PNGs once so every transition is 100% instant & zero-glitch
  useEffect(() => {
    [
      assets.idle,
      assets.idle2,
      assets.idle3,
      assets.blink,
      assets.visemeA,
      assets.visemeM,
      assets.thinking,
      assets.celebrating,
      assets.fullbodyIdle,
      assets.fullbodyWave,
      assets.fullbodyListen,
      assets.fullbodyBlink,
      assets.fullbodyCelebrating,
      assets.fullbodyDance1,
      assets.fullbodyDance2,
    ].forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
    });
  }, [assets]);

  useEffect(() => {
    return () => {
      if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
    };
  }, []);

  const supportsFullBody = size === 'lg' || size === 'hero' || size === 'stage';
  const activelyTalking = (isSpeaking || state === 'talking') && !isDancing;
  const danceActive = supportsFullBody && interactive && (isDancing || (isHovering && !activelyTalking && state !== 'thinking'));

  // Stable viewport size (NEVER resizes width/height abruptly when talking starts -> zero layout shift/glitch!)
  const dims = useMemo(() => {
    if (typeof size === 'number') return { w: size, h: size, round: true };
    return CLOSEUP_SIZE_MAP[size] || CLOSEUP_SIZE_MAP.md;
  }, [size]);

  // Smooth camera mode:
  // - Dance mode ALWAYS shows her full 5'10" dancing body!
  // - Talking or Thinking smoothly zooms into Close-Up portrait!
  // - Otherwise shows Full-Body standing (or user's manual camera toggle).
  const showCloseUp = useMemo(() => {
    if (!supportsFullBody) return true;
    if (danceActive) return false;
    if (cameraOverride === 'closeup') return true;
    if (cameraOverride === 'fullbody') return false;
    if (framing === 'closeup') return true;
    return activelyTalking || state === 'thinking';
  }, [supportsFullBody, danceActive, cameraOverride, framing, activelyTalking, state]);

  // Organic natural blinking every ~3.4s
  useEffect(() => {
    if (state === 'thinking' || state === 'celebrating' || danceActive) {
      setIsBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 150);
    }, 3400);
    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimeout);
    };
  }, [state, danceActive]);

  // Natural human standing body/arm movement cycle when idle (even when audio is muted)
  useEffect(() => {
    if (activelyTalking || danceActive || state === 'thinking' || state === 'celebrating') {
      return undefined;
    }
    const poses = [0, 1, 0, 2, 0, 1, 2];
    let idx = 0;
    const timer = setInterval(() => {
      idx = (idx + 1) % poses.length;
      setIdlePoseIdx(poses[idx]);
    }, 4200);
    return () => clearInterval(timer);
  }, [activelyTalking, danceActive, state]);

  // Smooth, buttery, ZERO-GLITCH speaking cadence (only cycles pixel-aligned close-up speech frames at calm 300ms rhythm)
  useEffect(() => {
    if (!activelyTalking) {
      setTalkBeat(0);
      return undefined;
    }
    const beats = [1, 2, 1, 0, 2, 1];
    let idx = 0;
    setTalkBeat(1);
    const timer = setInterval(() => {
      idx = (idx + 1) % beats.length;
      setTalkBeat(beats[idx]);
    }, 310);
    return () => clearInterval(timer);
  }, [activelyTalking]);

  // Joyful rhythmic 3D dance loop when clicked or hovered!
  useEffect(() => {
    if (!danceActive) {
      setDanceStep(0);
      return undefined;
    }
    let idx = 0;
    setDanceStep(0);
    const timer = setInterval(() => {
      idx = (idx + 1) % DANCE_SEQUENCE.length;
      setDanceStep(idx);
    }, 430);
    return () => clearInterval(timer);
  }, [danceActive]);

  const activeFullbodyKey = useMemo(() => {
    if (danceActive) return DANCE_SEQUENCE[danceStep] || 'fullbodyDance1';
    if (state === 'celebrating') return 'fullbodyCelebrating';
    if (idlePoseIdx === 1) return 'fullbodyWave';
    if (idlePoseIdx === 2) return 'fullbodyListen';
    return isBlinking ? 'fullbodyBlink' : 'fullbodyIdle';
  }, [danceActive, danceStep, state, idlePoseIdx, isBlinking]);

  // Close-up layer uses ONLY cleanly aligned facial frames when talking so arms/shoulders NEVER jump or glitch!
  const activeCloseupKey = useMemo(() => {
    if (state === 'thinking') return 'thinking';
    if (state === 'celebrating') return 'celebrating';
    if (activelyTalking) {
      if (talkBeat === 1) return 'visemeA';
      if (talkBeat === 2) return 'visemeM';
      return isBlinking ? 'blink' : 'idle';
    }
    if (idlePoseIdx === 1) return 'idle2';
    if (idlePoseIdx === 2) return 'idle3';
    return isBlinking ? 'blink' : 'idle';
  }, [state, activelyTalking, talkBeat, idlePoseIdx, isBlinking]);

  const activeVideo = activelyTalking
    ? assets.talkingVideo || assets.idleVideo
    : state === 'idle'
      ? assets.idleVideo
      : '';

  const triggerDanceBreak = (durationMs = 5200) => {
    if (!supportsFullBody) return;
    setCameraOverride(null);
    setIsDancing(true);
    const quip = DANCE_QUIPS[quipIdxRef.current % DANCE_QUIPS.length];
    quipIdxRef.current += 1;
    setDanceQuip(quip);
    if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
    danceTimerRef.current = setTimeout(() => {
      setIsDancing(false);
      setDanceQuip('');
    }, durationMs);
  };

  const handlePointerMove = (e) => {
    if (!interactive || !stageRef.current || dims.round) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 11;
    const rx = (0.5 - y) * 7;
    setTilt({
      rx: Math.max(-7, Math.min(7, rx)),
      ry: Math.max(-10, Math.min(10, ry)),
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    });
  };

  const handlePointerEnter = () => {
    if (interactive && supportsFullBody) setIsHovering(true);
  };

  const handlePointerLeave = () => {
    setIsHovering(false);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 28 });
  };

  const handleStageClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (!interactive || dims.round) return;
    if (isDancing) {
      setIsDancing(false);
      setDanceQuip('');
      if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
    } else {
      triggerDanceBreak(5400);
    }
  };

  const stateLabel = danceActive
    ? 'Gia is dancing with you!'
    : state === 'thinking'
      ? 'Gia is thinking...'
      : state === 'celebrating'
        ? 'Strong Match!'
        : activelyTalking
          ? 'Gia is coaching'
          : 'Click or hover to see Gia dance';

  const ringColor = danceActive
    ? 'rgba(200, 155, 84, 0.55)'
    : state === 'celebrating'
      ? 'rgba(45, 106, 79, 0.34)'
      : state === 'thinking'
        ? 'rgba(200, 155, 84, 0.45)'
        : activelyTalking
          ? 'rgba(143, 61, 86, 0.42)'
          : 'rgba(143, 61, 86, 0.18)';

  const fullbodyLayers = [
    ['fullbodyIdle', assets.fullbodyIdle],
    ['fullbodyBlink', assets.fullbodyBlink],
    ['fullbodyWave', assets.fullbodyWave],
    ['fullbodyListen', assets.fullbodyListen],
    ['fullbodyCelebrating', assets.fullbodyCelebrating],
    ['fullbodyDance1', assets.fullbodyDance1],
    ['fullbodyDance2', assets.fullbodyDance2],
  ];

  const closeupLayers = [
    ['idle', assets.idle],
    ['blink', assets.blink],
    ['idle2', assets.idle2],
    ['idle3', assets.idle3],
    ['visemeA', assets.visemeA],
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
      {/* Interactive 3D Stage (Constant dimensions -> ZERO layout jump or flicker!) */}
      <div
        ref={stageRef}
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        aria-label={isClickable ? 'Click or hover over 3D Gia to see her dance' : undefined}
        onClick={isClickable ? handleStageClick : undefined}
        onKeyDown={
          isClickable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleStageClick();
                }
              }
            : undefined
        }
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`gia-avatar-stage ${activelyTalking ? 'gia-speaking' : ''} ${danceActive ? 'gia-dancing-stage' : ''} ${state === 'thinking' ? 'gia-thinking' : ''} ${state === 'celebrating' ? 'gia-celebrating' : ''}`}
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
            : `0 0 0 1.5px ${danceActive ? 'rgba(200, 155, 84, 0.7)' : 'rgba(200, 155, 84, 0.35)'}, 0 18px 40px rgba(28, 36, 33, 0.10), inset 0 1px 0 rgba(255,255,255,0.9)`,
          overflow: 'hidden',
          cursor: isClickable ? 'pointer' : 'default',
          transform: dims.round
            ? undefined
            : `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: 'transform 0.22s ease-out, box-shadow 0.3s ease',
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
              background: danceActive
                ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(250, 244, 232, 0.95) 0%, rgba(200, 155, 84, 0.22) 48%, rgba(143, 61, 86, 0.08) 78%)`
                : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 255, 255, 0.85) 0%, rgba(200, 155, 84, 0.14) 45%, transparent 74%)`,
              pointerEvents: 'none',
              zIndex: 1,
              transition: 'background 0.3s ease',
            }}
          />
        )}

        {/* Warm Sanctuary Floor Shadow for Full-Body 5'10" Grounding */}
        {supportsFullBody && !showCloseUp && !dims.round && (
          <span
            aria-hidden="true"
            className={danceActive ? 'gia-shadow-bounce' : ''}
            style={{
              position: 'absolute',
              bottom: 10,
              left: '50%',
              transform: 'translateX(-50%)',
              width: '50%',
              height: 14,
              borderRadius: '50%',
              background: 'radial-gradient(ellipse at center, rgba(28, 36, 33, 0.20) 0%, rgba(28, 36, 33, 0) 72%)',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          />
        )}

        {/* Floating Champagne Music Notes & Sparkles When Dancing */}
        {danceActive && !dims.round && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 6 }}>
            <span className="gia-dance-note gia-note-1">♪</span>
            <span className="gia-dance-note gia-note-2">✦</span>
            <span className="gia-dance-note gia-note-3">♫</span>
          </div>
        )}

        {/* Subtle Champagne-Gold Aura Ring */}
        <span
          aria-hidden="true"
          className={activelyTalking || danceActive || state === 'thinking' || state === 'celebrating' ? 'gia-aura-pulse' : ''}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: dims.round ? '50%' : 24,
            border: `1.5px solid ${danceActive ? 'rgba(200, 155, 84, 0.65)' : activelyTalking ? 'rgba(143, 61, 86, 0.42)' : 'rgba(200, 155, 84, 0.35)'}`,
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
          <>
            {/* LAYER A: 5'10" FULL-BODY 3D GIA (Stays stably mounted for smooth zoom-out / dance!) */}
            {supportsFullBody && (
              <div
                className={danceActive ? 'gia-dance-groove' : 'gia-fullbody-breathe'}
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 3,
                  opacity: showCloseUp ? 0 : 1,
                  transform: showCloseUp ? 'scale(1.16) translateY(8%)' : 'scale(1) translateY(0)',
                  transition: 'opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1), transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
                  userSelect: 'none',
                  pointerEvents: 'none',
                }}
              >
                {fullbodyLayers.map(([key, src]) => {
                  const isVisible = key === activeFullbodyKey;
                  return (
                    <img
                      key={key}
                      src={src}
                      alt={isVisible && !showCloseUp ? '3D Full-Body Gia Career Strategist' : ''}
                      aria-hidden={!isVisible || showCloseUp}
                      draggable={false}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        objectPosition: 'center bottom',
                        opacity: isVisible ? 1 : 0,
                        transition: danceActive ? 'opacity 0.16s ease-in-out' : 'opacity 0.28s ease-in-out',
                        filter: 'drop-shadow(0 8px 14px rgba(28, 36, 33, 0.12))',
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* LAYER B: CLOSE-UP 3D GIA (Stays stably mounted -> smooth zero-glitch zoom-in when coaching!) */}
            <div
              className={activelyTalking ? 'gia-closeup-talk-motion' : 'gia-sprite-float'}
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 4,
                opacity: showCloseUp ? 1 : 0,
                transform: showCloseUp ? 'scale(1)' : 'scale(0.92)',
                transition: 'opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1), transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
                userSelect: 'none',
                pointerEvents: 'none',
              }}
            >
              {closeupLayers.map(([key, src]) => {
                const isVisible = key === activeCloseupKey;
                return (
                  <img
                    key={key}
                    src={src}
                    alt={isVisible && showCloseUp ? '3D Close-Up Gia Career Strategist' : ''}
                    aria-hidden={!isVisible || !showCloseUp}
                    draggable={false}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: dims.round ? '106%' : '108%',
                      height: dims.round ? '106%' : '108%',
                      left: dims.round ? '-3%' : '-4%',
                      top: dims.round ? '1%' : '-2%',
                      objectFit: 'contain',
                      objectPosition: 'center bottom',
                      opacity: isVisible ? 1 : 0,
                      transition: 'opacity 0.18s ease-in-out',
                      filter: 'drop-shadow(0 8px 14px rgba(28, 36, 33, 0.12))',
                    }}
                  />
                );
              })}
            </div>
          </>
        )}

        {/* Subtle Speaking Pulse Dots */}
        {activelyTalking && !dims.round && (
          <div
            aria-hidden="true"
            className="gia-sound-bars"
            style={{
              position: 'absolute',
              bottom: 10,
              right: 12,
              zIndex: 7,
              display: 'flex',
              alignItems: 'flex-end',
              gap: 3,
              padding: '5px 8px',
              borderRadius: 999,
              background: 'rgba(255, 253, 251, 0.92)',
              border: '1px solid rgba(143, 61, 86, 0.25)',
            }}
          >
            <span className="gia-bar gia-bar-1" />
            <span className="gia-bar gia-bar-2" />
            <span className="gia-bar gia-bar-3" />
          </div>
        )}

        {/* Encouraging Dance-Break Micro-Bubble */}
        {danceQuip && !dims.round && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              right: 10,
              zIndex: 8,
              padding: '7px 10px',
              borderRadius: 12,
              background: 'rgba(28, 36, 33, 0.92)',
              color: '#FAF6F2',
              fontSize: '0.72rem',
              lineHeight: 1.35,
              textAlign: 'center',
              boxShadow: '0 8px 18px rgba(0,0,0,0.18)',
            }}
          >
            {danceQuip}
          </div>
        )}
      </div>

      {/* Status Badge & Interactive Controls (Dance Break + Camera Toggle) */}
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
                color: danceActive ? '#845A1A' : state === 'celebrating' ? '#2D6A4F' : '#8F3D56',
                background: danceActive ? '#FAF4E8' : state === 'celebrating' ? '#EDF6F1' : '#F8EEF2',
                border: `1px solid ${danceActive ? '#E8D6B5' : state === 'celebrating' ? '#C7E3D4' : '#E3CCD5'}`,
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
                  background: danceActive ? '#C89B54' : state === 'celebrating' ? '#2D6A4F' : state === 'thinking' ? '#C89B54' : '#8F3D56',
                  display: 'inline-block',
                }}
              />
              {danceActive ? stateLabel : caption || stateLabel}
            </span>
          )}
          {allowCameraToggle && supportsFullBody && (
            <>
              <button
                type="button"
                onClick={() => triggerDanceBreak(5400)}
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: '#845A1A',
                  background: '#FAF4E8',
                  border: '1px solid #E8D6B5',
                  borderRadius: 999,
                  padding: '3px 9px',
                  cursor: 'pointer',
                }}
              >
                ✦ Dance
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsDancing(false);
                  setDanceQuip('');
                  setCameraOverride((prev) =>
                    prev === 'closeup' ? 'fullbody' : prev === 'fullbody' ? null : 'closeup'
                  );
                }}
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
                title="Switch between Full-Body Standing and Close-Up Portrait"
              >
                {showCloseUp ? 'Full-Body View' : 'Close-Up'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
