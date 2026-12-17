// Zero-Knowledge AES-256-GCM Encrypted Gemini AI Key Vault (PBKDF2-SHA256, 310,000 iterations)
// Plaintext API keys are NEVER stored in source code or public builds.
// Decrypted only in browser memory/sessionStorage when the owner enters the AI Access Code.

export const ENCRYPTED_AI_VAULT = {
  v: 1,
  alg: "AES-256-GCM",
  iterations: 310000,
  saltB64: "iYzXnUGWJmYv6KWeMj/qZA==",
  ivB64: "mgI8FV71RdFaMzt3",
  ciphertextB64: "APLc/8ThdfLf/wyZi7V7+PeB2Jfy9JrwzjpezvxppzqPyUGAKm2T/ffqR5mOqw3lKzLhbvZsujky8OTg9y9nIlKhWlJ3FiGZnWpVii1WHnkZA7Z6AywIFOl/0ifpWAYg7/3m/wH2eJyqOMOUIVrhxSKuK9iceCGOwg==",
  defaultModel: "gemini-3.5-flash-lite",
};

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function unlockBuiltInGeminiKey(accessCode) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto is unavailable. Please open StrateGia over HTTPS.");
  }
  const code = String(accessCode || "").trim();
  if (!code) throw new Error("Please enter the AI Access Code.");
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey("raw", enc.encode(code), { name: "PBKDF2" }, false, ["deriveKey"]);
  const aesKey = await subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: b64ToBytes(ENCRYPTED_AI_VAULT.saltB64),
      iterations: ENCRYPTED_AI_VAULT.iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  try {
    const plainBuf = await subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(ENCRYPTED_AI_VAULT.ivB64) },
      aesKey,
      b64ToBytes(ENCRYPTED_AI_VAULT.ciphertextB64)
    );
    const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
    if (!parsed?.apiKey) throw new Error("Invalid vault payload.");
    return {
      apiKey: parsed.apiKey,
      defaultModel: parsed.defaultModel || ENCRYPTED_AI_VAULT.defaultModel,
    };
  } catch {
    throw new Error("Incorrect AI Access Code. Please double-check the code or paste your own Gemini API key below.");
  }
}
