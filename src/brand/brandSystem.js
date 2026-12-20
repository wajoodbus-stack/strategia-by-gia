// StrateGia — Master Brand Identity & Quiet Luxury Relief Design Token System
// Co-authored by the Brand Strategist Agent (Wharton / Parsons) and Site Manager Agent.
import { BANNED_AI_WORDS } from '../constants.js';

export const STRATEGIA_BRAND_SYSTEM = {
  name: 'StrateGia',
  tagline: 'You breathe. StrateGia carries the search.',
  mission:
    'Help people find jobs they genuinely deserve and release the crushing mental stress of job searching when they are too drained to even think about it.',
  positioning: 'Quiet Luxury Career Relief Sanctuary — Zero Noise, Zero Fabrication, Zero Subscriptions.',
  palette: {
    canvas: '#F7F3EE',
    canvasDeep: '#EFE9E1',
    surface: '#FFFFFF',
    surfaceTint: '#FAF6F2',
    ink: '#1C2421',
    inkMuted: '#57605B',
    rosePrimary: '#8F3D56',
    roseLight: '#B55873',
    roseSoft: '#F8EEF2',
    sagePrimary: '#2D6A4F',
    sageSoft: '#EDF6F1',
    sageBorder: '#C7E3D4',
    champagneGold: '#C89B54',
    champagneSoft: '#FAF4E8',
    champagneBorder: '#E8D6B5',
    emeraldMatch: '#2D6A4F',
    emeraldSoft: '#EDF6F1',
    border: '#E8DFD5',
    borderStrong: '#D8C9BC',
  },
  typography: {
    display: "'Fraunces', 'Playfair Display', Georgia, 'Times New Roman', serif",
    sans: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  voice: {
    tone: 'Calm, grounding, deeply empathetic executive strategist — lowers cortisol, carries cognitive load, zero hustle-culture pressure, zero AI buzzwords.',
    bannedWords: BANNED_AI_WORDS,
  },
  seo: {
    title: 'StrateGia · Calm AI Career Relief, Job Matching & Truth-Locked Resume Studio',
    description:
      'Exhausted by job searching? Meet StrateGia: upload your resume once and let Gia carry the mental load with live 80%+ job matching, truth-locked human resumes, and career coaching.',
    themeColor: '#F7F3EE',
  },
};

export const AVATAR_ASSET_PATHS = {
  // Active 2.5D transparent PNG cutouts (portrait close-up & full-body standing)
  idle: './assets/gia-avatar/gia-idle.png',
  fullbodyIdle: './assets/gia-avatar/gia-fullbody-idle.png',
};

import { getPrivacySafeStorage, isTabOnlyStorageActive } from '../privacyShield.js';

export const CUSTOM_AVATAR_STORAGE_KEY = 'strategia_custom_gia_avatar_v2';

export function loadCustomAvatarAssets() {
  try {
    const sessRaw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CUSTOM_AVATAR_STORAGE_KEY) : null;
    const raw = sessRaw || (!isTabOnlyStorageActive() ? localStorage.getItem(CUSTOM_AVATAR_STORAGE_KEY) : null);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCustomAvatarAssets(map) {
  try {
    const store = getPrivacySafeStorage();
    if (store) store.setItem(CUSTOM_AVATAR_STORAGE_KEY, JSON.stringify(map || {}));
    if (isTabOnlyStorageActive() && typeof localStorage !== 'undefined') {
      localStorage.removeItem(CUSTOM_AVATAR_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}
