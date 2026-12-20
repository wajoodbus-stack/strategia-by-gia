// Shared Constants & Utility Primitives for StrateGia (Single Source of Truth)

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

export const BANNED_AI_WORDS = [
  'delve',
  'delved',
  'delving',
  'spearheaded',
  'spearhead',
  'tapestry',
  'testament',
  'leverage',
  'leveraged',
  'leveraging',
  'synergy',
  'synergies',
  'dynamic',
  'thrilled',
  'orchestrated',
  'orchestrate',
  'pioneered',
  'pioneer',
  'results-driven',
  'cutting-edge',
  'fostered',
  'foster',
  'landscape',
  'beacon',
  'unwavering',
];

// Matches concrete quantified metrics & scope indicators (percentages, currency, multipliers, counts with units)
export const METRIC_REGEX =
  /\d+%|\$\s*\d|\b\d+(?:\.\d+)?[xX]\b|\b\d{2,}\b|\b\d+\+|\b\d+\s*(?:teams?|regions?|sites?|stores?|clinics?|projects?|clients?|users?|members?|associates?|engineers?|analysts?|vendors?|countries?|states?|quarters?|months?|years?|weeks?|days?|hours?|departments?|programs?|proposals?|accounts?)\b/i;

export function escapeRx(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
