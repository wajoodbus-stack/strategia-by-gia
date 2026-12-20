// Retired Client-Side Vault Module
// Security hardening: Zero static or encrypted founder API keys are bundled in client JavaScript.
// Live Gemini AI runs through the server-side /api/gemini Vercel proxy (with GEMINI_API_KEY stored
// strictly in server environment variables) or an optional user-provided personal key scoped by UID.

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';

export async function unlockBuiltInGeminiKey() {
  throw new Error(
    'Built-in client key vaults have been retired for security. Use StrateGia on Vercel (/api/gemini server proxy) or enter your own personal Gemini API key in Settings.'
  );
}
