import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_ASSET_PATHS } from '../brand/brandSystem.js';

// Interactive 2.5D Layered 3D Parallax Tilt Card for Gia
// Uses the exact existing isolated transparent PNG cutout (zero extra emotion sprites)
// stacked across 4 genuine CSS 3D Z-depth layers (perspective: 1000px, preserve-3d):
//   - Base Card Layer (translateZ(0px)): Frosted glass card + dynamic opposing ambient drop shadow
//   - Mid-Background Accent Layer (translateZ(20px)): Minimal floating geometric accents & radial glow
//   - Main Avatar Layer (translateZ(55px)): Isolated cutout popping out above top card frame + 4s float
//   - Foreground Specular Glare Layer (translateZ(75px)): Cursor-tracked diagonal sheen + 1px inner border
// Physics: Smooth 60fps requestAnimationFrame lerp spring capped at +/-12deg on desktop mousemove,
// mobile touch drag, and gentle deviceorientation, easing softly back to center on release.

const MAX_TILT_DEG = 12;

const SIZE_SPEC = {
  xs: { w: 48, h: 48, radius: 14, popTop: 8, zMid: 8, zAvatar: 20, zGlare: 28, compact: true, portraitWidthPct: 122 },
  sm: { w: 66, h: 64, radius: 18, popTop: 14, zMid: 10, zAvatar: 26, zGlare: 36, compact: true, portraitWidthPct: 124 },
  md: { w: 108, h: 104, radius: 22, popTop: 22, zMid: 14, zAvatar: 38, zGlare: 52, compact: true, portraitWidthPct: 124 },
  lg: { w: 196, h: 204, radius: 24, popTop: 34, zMid: 20, zAvatar: 55, zGlare: 75, compact: false, portraitWidthPct: 124 },
  hero: { w: 236, h: 242, radius: 26, popTop: 42, zMid: 20, zAvatar: 55, zGlare: 75, compact: false, portraitWidthPct: 126 },
  stage: { w: 248, h: 254, radius: 26, popTop: 44, zMid: 20, zAvatar: 55, zGlare: 75, compact: false, portraitWidthPct: 126 },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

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
  const [viewMode, setViewMode] = useState(framing === 'fullbody' ? 'fullbody' : 'portrait');
  const cardRef = useRef(null);
  const rafRef = useRef(null);
  const pointerActiveRef = useRef(false);
  const gyroOriginRef = useRef(null);

  // Smooth spring/lerp physics refs (zero React re-renders per mousemove frame!)
  const targetRef = useRef({ rx: 0, ry: 0, gx: 32, gy: 22, glareOp: 0.24 });
  const currentRef = useRef({ rx: 0, ry: 0, gx: 32, gy: 22, glareOp: 0.24 });

  const spec = useMemo(() => {
    if (typeof size === 'number') {
      return {
        w: size,
        h: size,
        radius: Math.round(size * 0.26),
        popTop: Math.round(size * 0.14),
        zMid: 10,
        zAvatar: 28,
        zGlare: 38,
        compact: size < 140,
        portraitWidthPct: 122,
      };
    }
    return SIZE_SPEC[size] || SIZE_SPEC.md;
  }, [size]);

  const assets = useMemo(
    () => ({
      portrait: customAssets?.idle || AVATAR_ASSET_PATHS.idle,
      fullbody: customAssets?.fullbodyIdle || AVATAR_ASSET_PATHS.fullbodyIdle,
      idleVideo: customAssets?.idleVideo || '',
      talkingVideo: customAssets?.talkingVideo || '',
    }),
    [customAssets]
  );

  // Single exact character cutout (portrait pop-out by default; optional full-body toggle on showcase cards)
  const useFullBody = !spec.compact && viewMode === 'fullbody';
  const avatarSrc = useFullBody ? assets.fullbody : assets.portrait;
  const activelyTalking = Boolean(isSpeaking || state === 'talking');
  const activeVideo = activelyTalking
    ? assets.talkingVideo || assets.idleVideo
    : state === 'idle'
      ? assets.idleVideo
      : '';

  // Apply interpolated 3D CSS variables directly to DOM at 60fps
  const applyCssVars = (cur) => {
    const el = cardRef.current;
    if (!el) return;
    const shadowScale = spec.compact ? 0.65 : 1;
    const sx = (-cur.ry * 1.9 * shadowScale).toFixed(2);
    const sy = ((spec.compact ? 11 : 22) + cur.rx * 1.5 * shadowScale).toFixed(2);
    const sx2 = (-cur.ry * 0.9 * shadowScale).toFixed(2);
    const sy2 = ((spec.compact ? 5 : 10) + cur.rx * 0.8 * shadowScale).toFixed(2);
    const avSx = (-cur.ry * 1.05 * shadowScale).toFixed(2);
    const avSy = ((spec.compact ? 8 : 14) + cur.rx * 0.75 * shadowScale).toFixed(2);

    el.style.setProperty('--rx', `${cur.rx.toFixed(3)}deg`);
    el.style.setProperty('--ry', `${cur.ry.toFixed(3)}deg`);
    el.style.setProperty('--gx', `${cur.gx.toFixed(1)}%`);
    el.style.setProperty('--gy', `${cur.gy.toFixed(1)}%`);
    el.style.setProperty('--glare-op', cur.glareOp.toFixed(3));
    el.style.setProperty('--sx', `${sx}px`);
    el.style.setProperty('--sy', `${sy}px`);
    el.style.setProperty('--sx2', `${sx2}px`);
    el.style.setProperty('--sy2', `${sy2}px`);
    el.style.setProperty('--av-sx', `${avSx}px`);
    el.style.setProperty('--av-sy', `${avSy}px`);
  };

  const startLoop = () => {
    if (rafRef.current !== null) return;
    const tick = () => {
      const t = targetRef.current;
      const c = currentRef.current;
      const ease = pointerActiveRef.current ? 0.12 : 0.075;

      c.rx += (t.rx - c.rx) * ease;
      c.ry += (t.ry - c.ry) * ease;
      c.gx += (t.gx - c.gx) * ease;
      c.gy += (t.gy - c.gy) * ease;
      c.glareOp += (t.glareOp - c.glareOp) * ease;

      applyCssVars(c);

      const settled =
        Math.abs(t.rx - c.rx) < 0.02 &&
        Math.abs(t.ry - c.ry) < 0.02 &&
        Math.abs(t.gx - c.gx) < 0.15 &&
        Math.abs(t.gy - c.gy) < 0.15 &&
        Math.abs(t.glareOp - c.glareOp) < 0.004;

      if (settled && !pointerActiveRef.current) {
        c.rx = t.rx;
        c.ry = t.ry;
        c.gx = t.gx;
        c.gy = t.gy;
        c.glareOp = t.glareOp;
        applyCssVars(c);
        rafRef.current = null;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  // Cleanup RAF on unmount
  useEffect(() => {
    applyCssVars(currentRef.current);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [spec.compact]);

  // Gentle mobile deviceorientation parallax on showcase cards (capped cleanly at +/-12deg)
  useEffect(() => {
    if (!interactive || spec.compact || typeof window === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;

    const onOrientation = (e) => {
      if (pointerActiveRef.current) return;
      if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
      if (!gyroOriginRef.current) {
        gyroOriginRef.current = { beta: e.beta, gamma: e.gamma };
      }
      const dBeta = e.beta - gyroOriginRef.current.beta;
      const dGamma = e.gamma - gyroOriginRef.current.gamma;
      const rx = clamp(-dBeta * 0.35, -MAX_TILT_DEG, MAX_TILT_DEG);
      const ry = clamp(dGamma * 0.4, -MAX_TILT_DEG, MAX_TILT_DEG);
      targetRef.current = {
        rx,
        ry,
        gx: clamp(50 + (ry / MAX_TILT_DEG) * 35, 10, 90),
        gy: clamp(35 - (rx / MAX_TILT_DEG) * 30, 10, 90),
        glareOp: 0.38,
      };
      startLoop();
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [interactive, spec.compact]);

  const updateTargetFromClientPoint = (clientX, clientY) => {
    if (!interactive || !cardRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;

    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = clamp((clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((clientY - rect.top) / rect.height, 0, 1);

    // Normalized [-1, 1] -> capped strictly at +/-12 degrees
    const nx = (x - 0.5) * 2;
    const ny = (y - 0.5) * 2;
    const maxDeg = spec.compact ? 9 : MAX_TILT_DEG;

    pointerActiveRef.current = true;
    targetRef.current = {
      rx: clamp(-ny * maxDeg, -maxDeg, maxDeg),
      ry: clamp(nx * maxDeg, -maxDeg, maxDeg),
      gx: x * 100,
      gy: y * 100,
      glareOp: 0.58,
    };
    startLoop();
  };

  const resetTiltToCenter = () => {
    pointerActiveRef.current = false;
    targetRef.current = { rx: 0, ry: 0, gx: 32, gy: 22, glareOp: 0.24 };
    startLoop();
  };

  const handleMouseMove = (e) => {
    updateTargetFromClientPoint(e.clientX, e.clientY);
  };

  const handleTouchMove = (e) => {
    const touch = e.touches?.[0];
    if (touch) updateTargetFromClientPoint(touch.clientX, touch.clientY);
  };

  const stateLabel =
    state === 'thinking'
      ? 'Gia is analyzing...'
      : state === 'celebrating'
        ? 'Strong Match'
        : activelyTalking
          ? 'Gia is coaching'
          : '3D Parallax Card';

  const statusAccent =
    state === 'celebrating'
      ? { color: '#2D6A4F', bg: '#EDF6F1', border: '#C7E3D4', dot: '#2D6A4F' }
      : state === 'thinking'
        ? { color: '#845A1A', bg: '#FAF4E8', border: '#E8D6B5', dot: '#C89B54' }
        : { color: '#8F3D56', bg: '#F8EEF2', border: '#E3CCD5', dot: '#8F3D56' };

  const cardStyle = {
    width: spec.w,
    height: spec.h,
    '--card-radius': `${spec.radius}px`,
    '--z-mid': `${spec.zMid}px`,
    '--z-avatar': `${spec.zAvatar}px`,
    '--z-glare': `${spec.zGlare}px`,
    cursor: onClick ? 'pointer' : interactive ? 'grab' : 'default',
  };

  return (
    <div
      className={`gia-avatar-wrap ${className}`}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: spec.compact ? 6 : 12,
        flexShrink: 0,
        position: 'relative',
      }}
    >
      {/* Perspective 1000px Stage with generous top breathing room for out-of-bounds 3D pop-out */}
      <div
        className="gia-parallax-scene"
        style={{
          paddingTop: spec.popTop,
          paddingLeft: spec.compact ? 4 : 10,
          paddingRight: spec.compact ? 4 : 10,
          paddingBottom: spec.compact ? 4 : 8,
        }}
      >
        <div
          ref={cardRef}
          className={`gia-tilt-card ${activelyTalking ? 'gia-speaking' : ''}`}
          style={cardStyle}
          role={onClick ? 'button' : undefined}
          tabIndex={onClick ? 0 : undefined}
          aria-label={onClick ? 'Interact with Gia 3D card' : 'Interactive 3D Gia Career Strategist Card'}
          onClick={onClick || undefined}
          onKeyDown={
            onClick
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick();
                  }
                }
              : undefined
          }
          onMouseMove={handleMouseMove}
          onMouseLeave={resetTiltToCenter}
          onTouchStart={handleTouchMove}
          onTouchMove={handleTouchMove}
          onTouchEnd={resetTiltToCenter}
          onTouchCancel={resetTiltToCenter}
        >
          {/* LAYER 1: Base Card Layer (translateZ(0px)) — Frosted Glass + Dynamic Opposing Drop Shadow */}
          <div className="gia-layer-base" aria-hidden="true" />

          {/* LAYER 2: Mid-Background Accent Layer (translateZ(20px)) — Radial Glow & Minimal Geometric Accents */}
          <div className="gia-layer-mid" aria-hidden="true">
            <div className="gia-mid-glow" />
            <div className="gia-mid-ring" />
            {!spec.compact && (
              <>
                <div className="gia-mid-arc" />
                <div className="gia-mid-diamond" />
                <div className="gia-mid-dot" />
              </>
            )}
          </div>

          {/* LAYER 3: Main Avatar Layer (translateZ(55px)) — Out-of-Bounds Top Pop-Out + 4s Idle Float */}
          <div className="gia-layer-avatar">
            <div className="gia-avatar-float">
              {activeVideo ? (
                <video
                  src={activeVideo}
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: 'center 12%',
                    borderRadius: spec.radius,
                    display: 'block',
                  }}
                />
              ) : (
                <img
                  src={avatarSrc}
                  alt="Gia Career Strategist"
                  draggable={false}
                  className="gia-avatar-cutout"
                  style={
                    useFullBody
                      ? { width: 'auto', height: '122%', maxWidth: 'none' }
                      : { width: `${spec.portraitWidthPct || 124}%`, height: 'auto', maxWidth: 'none' }
                  }
                />
              )}
            </div>
          </div>

          {/* LAYER 4: Foreground Specular Glare Layer (translateZ(75px)) — Diagonal Sheen + Crisp 1px Inner Border */}
          <div
            className={`gia-layer-glare ${activelyTalking || state === 'thinking' ? 'gia-aura-pulse' : ''}`}
            aria-hidden="true"
          >
            <div className="gia-glare-sheen" />
          </div>

          {/* Subtle Speaking Audio-Pulse Indicator when Coaching */}
          {activelyTalking && !spec.compact && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                transform: `translateZ(${spec.zGlare + 6}px)`,
                display: 'flex',
                alignItems: 'flex-end',
                gap: 3,
                padding: '5px 8px',
                borderRadius: 999,
                background: 'rgba(255, 253, 251, 0.92)',
                border: '1px solid rgba(143, 61, 86, 0.24)',
                boxShadow: '0 4px 12px rgba(28, 36, 33, 0.08)',
                pointerEvents: 'none',
              }}
            >
              <span className="gia-bar gia-bar-1" />
              <span className="gia-bar gia-bar-2" />
              <span className="gia-bar gia-bar-3" />
            </div>
          )}
        </div>
      </div>

      {/* Minimal, Uncluttered Footer Pill & Optional Framing Switch */}
      {(showBadge || caption || (allowCameraToggle && !spec.compact)) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {(showBadge || caption) && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.72rem',
                fontWeight: 700,
                color: statusAccent.color,
                background: statusAccent.bg,
                border: `1px solid ${statusAccent.border}`,
                padding: '4px 11px',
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
                  background: statusAccent.dot,
                  display: 'inline-block',
                }}
              />
              {caption || stateLabel}
            </span>
          )}
          {allowCameraToggle && !spec.compact && (
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'portrait' ? 'fullbody' : 'portrait'))}
              style={{
                fontSize: '0.68rem',
                fontWeight: 600,
                color: 'var(--ink-2)',
                background: '#FFFFFF',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '4px 10px',
                cursor: 'pointer',
              }}
              title="Toggle between Portrait Pop-Out and Full-Body Card"
            >
              {useFullBody ? 'Portrait Pop-Out' : 'Full-Body'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
