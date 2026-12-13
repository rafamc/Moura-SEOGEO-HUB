import crypto from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const STATE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getRawEncryptionSecret(): string {
  return (
    process.env.OAUTH_ENCRYPTION_KEY ||
    process.env.TOKEN_ENCRYPTION_KEY ||
    ""
  ).trim();
}

function getEncryptionKey(): Buffer {
  const raw = getRawEncryptionSecret();
  if (!raw || raw.includes("<chave-") || raw.includes("<64-")) {
    throw new Error(
      "OAUTH_ENCRYPTION_KEY (ou TOKEN_ENCRYPTION_KEY) não configurada. Defina uma chave hexadecimal de 64 caracteres (32 bytes) ou base64 em .env.local."
    );
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  const b64 = Buffer.from(raw, "base64");
  if (b64.length === 32) {
    return b64;
  }
  // Fallback: derive deterministic 32-byte key via SHA-256 if user passed an arbitrary passphrase
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function isTokenEncryptionConfigured(): boolean {
  const raw = getRawEncryptionSecret();
  return Boolean(raw && !raw.includes("<chave-") && !raw.includes("<64-"));
}

/**
 * Encrypts a secret string (e.g., Google OAuth refresh_token) using AES-256-GCM.
 * Output format: `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>`
 */
export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv, { authTagLength: AUTH_TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts a secret string produced by `encryptToken`.
 */
export function decryptToken(ciphertext: string): string {
  const key = getEncryptionKey();
  const parts = (ciphertext || "").split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Formato de token criptografado inválido.");
  }
  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");

  const decipher = crypto.createDecipheriv(ALGO, key, iv, { authTagLength: AUTH_TAG_BYTES });
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}

export interface SignedOAuthStatePayload {
  siteId: string;
  userId: string;
  returnTo: string;
  ts: number;
}

/**
 * Creates an HMAC-SHA256 signed state parameter for Google OAuth 2.0 CSRF protection.
 */
export function signOAuthState(payload: SignedOAuthStatePayload): string {
  const key = getEncryptionKey();
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

/**
 * Verifies signature and TTL of an OAuth state parameter created by `signOAuthState`.
 */
export function verifyOAuthState(state: string): SignedOAuthStatePayload {
  const key = getEncryptionKey();
  const parts = (state || "").split(".");
  if (parts.length !== 2) {
    throw new Error("Parâmetro state OAuth inválido.");
  }
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac("sha256", key).update(encoded).digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("Assinatura do parâmetro state OAuth inválida.");
  }

  let parsed: SignedOAuthStatePayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedOAuthStatePayload;
  } catch {
    throw new Error("Payload do state OAuth corrompido.");
  }

  if (!parsed.siteId || !parsed.userId || typeof parsed.ts !== "number") {
    throw new Error("Dados obrigatórios ausentes no state OAuth.");
  }
  if (Date.now() - parsed.ts > STATE_TTL_MS) {
    throw new Error("Sessão de autorização Google expirou. Clique em 'Conectar Conta Google' novamente.");
  }

  return parsed;
}
