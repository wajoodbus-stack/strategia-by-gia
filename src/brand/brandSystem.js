// StrateGia by Gia — Master Brand Identity & Design Token System
// Governed by the Branding & Growth Marketing Agent (Wharton / Parsons Standard).

export const STRATEGIA_BRAND_SYSTEM = {
  name: 'StrateGia',
  submark: 'by Gia',
  tagline: 'Warm executive career strategy, truth-locked tailoring, and future-proof coaching.',
  palette: {
    canvas: '#FAF8F5',
    surface: '#FFFFFF',
    surfaceTint: '#FDF7F9',
    ink: '#14161F',
    inkMuted: '#5A5563',
    rosePrimary: '#9E2A5B',
    roseLight: '#C84B7E',
    roseSoft: '#F9EAF0',
    champagneGold: '#D4A359',
    champagneSoft: '#FBF4E7',
    emeraldMatch: '#15803D',
    emeraldSoft: '#ECFDF3',
    border: '#EDE4E8',
    borderStrong: '#DFC9D3',
  },
  typography: {
    display: "'Fraunces', 'Playfair Display', Georgia, 'Times New Roman', serif",
    sans: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  voice: {
    tone: 'Warm, sharp, calm, executive-founder strategist — never robotic, never corporate-cold, zero hype fluff.',
    bannedWords: [
      'delve', 'spearheaded', 'tapestry', 'testament', 'leverage', 'synergy',
      'dynamic', 'thrilled', 'orchestrated', 'pioneered', 'results-driven',
      'cutting-edge', 'fostered', 'landscape', 'beacon', 'unwavering',
    ],
  },
  seo: {
    title: 'StrateGia by Gia · AI Career Strategist & Truth-Locked Resume Studio',
    description:
      'Meet Cartoon Gia: your calm, truth-locked AI career strategist for 5-year future-of-work roadmaps, 30-75+ live job matching, zero-AI-trace resume tailoring, and negotiation coaching.',
    themeColor: '#FAF8F5',
  },
};

export const AVATAR_ASSET_PATHS = {
  idle: './assets/gia-avatar/gia-idle.png',
  blink: './assets/gia-avatar/gia-blink.png',
  talking1: './assets/gia-avatar/gia-talking-1.png',
  talking2: './assets/gia-avatar/gia-talking-2.png',
  thinking: './assets/gia-avatar/gia-thinking.png',
  celebrating: './assets/gia-avatar/gia-celebrating.png',
};

export const CUSTOM_AVATAR_STORAGE_KEY = 'strategia_custom_gia_avatar_v1';

export function loadCustomAvatarAssets() {
  try {
    const raw = localStorage.getItem(CUSTOM_AVATAR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomAvatarAssets(map) {
  try {
    localStorage.setItem(CUSTOM_AVATAR_STORAGE_KEY, JSON.stringify(map || {}));
    return true;
  } catch {
    return false;
  }
}
