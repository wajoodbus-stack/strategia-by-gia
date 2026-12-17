// Zero-Knowledge AES-256-GCM Encrypted Gemini AI Key Vault (PBKDF2-SHA256, 310,000 iterations)
// Plaintext API keys are NEVER stored in source code or public builds.
// Decrypted only locally in the user browser via private Auto-AI link or Access Code.

export const ENCRYPTED_AI_VAULT = {
  v: 2,
  alg: "AES-256-GCM",
  iterations: 310000,
  saltB64: "zA1ruuBtr3mBxd3uhP0PrA==",
  ivB64: "0OAdEWXQ7FRvpQtI",
  ciphertextB64: "3kP+cNSTcBoG47LPriF0EXblDUOQ5z8rsr1CUgZvVhu1BoWqgqR79mNTJPSi4ji8yHLBiPsUg8cxFW3UdWe0F0nZi1m68qCGGJC23/T5wqOrEjdI6WVJPTbUtnQ9qpJI63eBMpkhim5PzfPjKXd400Hlaa11a9Biag==",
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
