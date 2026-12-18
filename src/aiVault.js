// Zero-Knowledge AES-256-GCM Encrypted Site & Gemini 3.5 AI Vault (PBKDF2-SHA256, 310,000 iterations)
// Plaintext API keys and passcodes are NEVER stored in source code or public builds.
// Entering the site passcode unlocks StrateGia and activates built-in Gemini 3.5 AI automatically.

export const ENCRYPTED_AI_VAULT = {
  v: 3,
  alg: "AES-256-GCM",
  iterations: 310000,
  saltB64: "CXYGfLJH/ezCRt+qV7uD2A==",
  ivB64: "yGAXiL4POCVfVKN0",
  ciphertextB64: "+eEooCdYMMBP4vmv4EC2INZytzNkqeVZoksb8v77pR7Dqw+4+3MggYZtJYJ064cfOn0C+bVakjcu8l8UXxmFffQ16Pb6hwOxmUJimdi2V22MjLkZeS+n2d4G3sogrUqEbo/EJJYR634hgZKOjRoBaZBCHXI+21RpD1GpHqOaFZjC4a+ZnApr/GKnbTA9sC5i6HZW",
  defaultModel: "gemini-2.5-flash-lite",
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
    throw new Error("Secure Web Crypto is unavailable. Please open StrateGia over HTTPS.");
  }
  const code = String(accessCode || "").trim();
  if (!code) throw new Error("Please enter the site password.");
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
    throw new Error("Incorrect password. Please try again.");
  }
}
