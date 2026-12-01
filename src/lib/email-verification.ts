import { createHash, randomBytes } from "node:crypto";

export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

export function hashTokenEmail(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Token acak 32 byte; yang disimpan hanya hash-nya. */
export function buatTokenEmail(): {
  token: string;
  hash: string;
  expiresAt: string;
} {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    hash: hashTokenEmail(token),
    expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS).toISOString(),
  };
}

/** Cek kedaluwarsa di modul biasa (bukan komponen) supaya aturan purity React tenang. */
export function tokenKedaluwarsa(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() <= Date.now();
}

export function sekarangIso(): string {
  return new Date().toISOString();
}
