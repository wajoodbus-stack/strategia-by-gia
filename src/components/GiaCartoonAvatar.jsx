import React, { useEffect, useMemo, useState } from 'react';
import { AVATAR_ASSET_PATHS } from '../brand/brandSystem.js';

// Unified 60fps Animated Cartoon Gia Avatar Rig
// Supports BOTH custom Google Flow looping videos (.webm/.mp4 uploaded via /admin)
// AND native zero-fragility real-time animation driven by our 6 pixel-aligned
// transparent PNG sprite frames (natural eye-blinking every ~3.5s, gentle breathing float,
// dynamic dual-frame mouth lip-sync timed to speech/streaming, and glowing rose-gold aura rings).

const SIZE_MAP = {
  xs: 46,
  sm: 64,
  md: 96,
  lg: 148,
  hero: 210,
};

export default function GiaCartoonAvatar({
  state = 'idle', // 'idle' | 'thinking' | 'talking' | 'celebrating'
  isSpeaking = false,
  size = 'md',
  customAssets = null,
  showBadge = false,
  caption = '',
  className = '',
  onClick = null,
}) {
  const px = typeof size === 'number' ? size : SIZE_MAP[size] || 96;
  const [isBlinking, setIsBlinking] = useState(false);
  const [mouthStep, setMouthStep] = useState(0); // 0 = idle, 1 = talking1, 2 = talking2

  const assets = useMemo(
    () => ({
      idle: customAssets?.idle || AVATAR_ASSET_PATHS.idle,
      blink: customAssets?.blink || AVATAR_ASSET_PATHS.blink,
      talking1: customAssets?.talking1 || AVATAR_ASSET_PATHS.talking1,
      talking2: customAssets?.talking2 || AVATAR_ASSET_PATHS.talking2,
      thinking: customAssets?.thinking || AVATAR_ASSET_PATHS.thinking,
      celebrating: customAssets?.celebrating || AVATAR_ASSET_PATHS.celebrating,
      idleVideo: customAssets?.idleVideo || '',
      talkingVideo: customAssets?.talkingVideo || '',
    }),
    [customAssets]
  );

  // Preload all 6 sprite PNGs once so blink & lip-sync frame swaps are 100% flicker-free
  useEffect(() => {
    [assets.idle, assets.blink, assets.talking1, assets.talking2, assets.thinking, assets.celebrating].forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
    });
  }, [assets]);

  const activelyTalking = isSpeaking || state === 'talking';

  // Natural eye-blinking cycle every ~3.4s when in idle or talking state
  useEffect(() => {
    if (state === 'thinking' || state === 'celebrating') {
      setIsBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 140);
    }, 3450);
    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimeout);
    };
  }, [state]);

  // Organic conversational lip-sync cadence timed to speaking/streaming state
  useEffect(() => {
    if (!activelyTalking) {
      setMouthStep(0);
      return undefined;
    }
    const pattern = [1, 2, 1, 0, 2, 1, 2, 1, 0, 1];
    let idx = 0;
    setMouthStep(1);
    const timer = setInterval(() => {
      idx = (idx + 1) % pattern.length;
      setMouthStep(pattern[idx]);
    }, 155);
    return () => clearInterval(timer);
  }, [activelyTalking]);

  const activeSprite = useMemo(() => {
    if (state === 'thinking') return assets.thinking;
    if (state === 'celebrating') return assets.celebrating;
    if (activelyTalking) {
      if (mouthStep === 1) return assets.talking1;
      if (mouthStep === 2) return assets.talking2;
      return isBlinking ? assets.blink : assets.idle;
    }
    return isBlinking ? assets.blink : assets.idle;
  }, [state, activelyTalking, mouthStep, isBlinking, assets]);

  const activeVideo = activelyTalking
    ? assets.talkingVideo || assets.idleVideo
    : state === 'idle'
      ? assets.idleVideo
      : '';

  const stateLabel =
    state === 'thinking'
      ? 'Analyzing...'
      : state === 'celebrating'
        ? 'Top Match!'
        : activelyTalking
          ? 'Gia is coaching'
          : 'Gia · Career Strategist';

  const ringColor =
    state === 'celebrating'
      ? 'rgba(21, 128, 61, 0.32)'
      : state === 'thinking'
        ? 'rgba(212, 163, 89, 0.42)'
        : activelyTalking
          ? 'rgba(200, 75, 126, 0.44)'
          : 'rgba(158, 42, 91, 0.22)';

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick || undefined}
      className={`gia-avatar-wrap ${className}`}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        background: 'transparent',
        border: 'none',
        padding: 0,
        cursor: onClick ? 'pointer' : 'default',
        flexShrink: 0,
      }}
    >
      <div
        className={`gia-avatar-stage ${activelyTalking ? 'gia-speaking' : ''} ${state === 'thinking' ? 'gia-thinking' : ''} ${state === 'celebrating' ? 'gia-celebrating' : ''}`}
        style={{
          position: 'relative',
          width: px,
          height: px,
          borderRadius: '50%',
          background:
            'radial-gradient(circle at 50% 35%, #FFF9FB 0%, #F9EAF0 62%, #F1DCE6 100%)',
          boxShadow: `0 0 0 2.5px #FFFFFF, 0 0 0 4.5px ${ringColor}, 0 12px 28px rgba(158, 42, 91, 0.16)`,
          overflow: 'hidden',
          transition: 'box-shadow 0.25s ease, transform 0.25s ease',
        }}
      >
        {/* Subtle Champagne-Gold & Rose Ambient Aura Ring */}
        <span
          aria-hidden="true"
          className={activelyTalking || state === 'thinking' || state === 'celebrating' ? 'gia-aura-pulse' : ''}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid rgba(212, 163, 89, 0.5)',
            pointerEvents: 'none',
            zIndex: 3,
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
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 12%',
              display: 'block',
            }}
          />
        ) : (
          <img
            src={activeSprite}
            alt="Animated Cartoon Gia, StrateGia Career Strategist"
            draggable={false}
            className="gia-sprite-float"
            style={{
              width: '104%',
              height: '104%',
              objectFit: 'contain',
              objectPosition: 'center bottom',
              transform: 'translate(-2%, 2%)',
              display: 'block',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {(showBadge || caption) && (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: '0.72rem',
            fontWeight: 700,
            color: state === 'celebrating' ? '#15803D' : '#9E2A5B',
            background: state === 'celebrating' ? '#ECFDF3' : '#F9EAF0',
            border: `1px solid ${state === 'celebrating' ? '#BBF7D0' : '#DFC9D3'}`,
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
              background: state === 'celebrating' ? '#15803D' : state === 'thinking' ? '#D4A359' : '#9E2A5B',
              display: 'inline-block',
            }}
          />
          {caption || stateLabel}
        </span>
      )}
    </Wrapper>
  );
}
