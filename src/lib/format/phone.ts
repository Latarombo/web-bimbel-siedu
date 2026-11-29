/**
 * Utilitas Normalisasi & Validasi Nomor Telepon Seluler Indonesia
 * Sesuai Standar Kominfo RI dan Operator Telekomunikasi Indonesia
 * (Telkomsel, Indosat, XL Axiata, Smartfren, Tri):
 * - Awalan seluler konsisten: 08... atau +628... (serta 628.../8... saat normalisasi)
 * - Panjang nomor setelah dinormalisasi: 10 s/d 13 digit (format 08xxxxxxxxxx)
 * - Karakter konsisten saat ketik: hanya digit 0-9 dan tanda + di awal
 */

export const PHONE_INPUT_MAX_LENGTH = 15; // +628 + maks 11 digit = 15 karakter
export const PHONE_PLACEHOLDER = '08xxxxxxxxxx / +628xxxxxxxxxx';
const PHONE_MIGRATION_PLACEHOLDER = /^\+62-000-0000-0000$/;

/**
 * Membersihkan input nomor telepon saat pengguna mengetik:
 * - Hanya mengizinkan '+' di posisi awal dan digit 0-9.
 * - Membatasi digit:
 *   - Awalan '+' (mis. +628...): maks 14 digit (total 15 karakter dengan '+').
 *   - Awalan '62': maks 14 digit.
 *   - Awalan '0' ('08...') atau lainnya: maks 13 digit.
 */
export function sanitizePhoneInput(raw: string): string {
  const trimmedStart = raw.trimStart();
  const hasPlus = trimmedStart.startsWith('+');
  const digits = raw.replace(/\D/g, '');

  if (hasPlus) {
    return `+${digits.slice(0, 14)}`;
  }
  const maxDigits = digits.startsWith('62') ? 14 : 13;
  return digits.slice(0, maxDigits);
}

/**
 * Menghapus pemisah lama (spasi, tanda hubung, kurung, titik) bila ada.
 */
export function cleanPhoneInput(phone: string): string {
  return phone.trim().replace(/[\s\-().]/g, '');
}

/**
 * Normalisasi nomor HP Indonesia ke format standar nasional "08xxxxxxxxxx".
 * Contoh:
 * - "+6281234567890" -> "081234567890"
 * - "6281234567890"  -> "081234567890"
 * - "81234567890"    -> "081234567890"
 */
export function normalizeIndonesianPhone(phone: string): string {
  const clean = cleanPhoneInput(phone);
  if (!clean) return '';

  if (clean.startsWith('+62')) {
    return '0' + clean.slice(3);
  }
  if (clean.startsWith('62')) {
    return '0' + clean.slice(2);
  }
  if (clean.startsWith('8')) {
    return '0' + clean;
  }
  return clean;
}

/**
 * Format tampilan nomor telepon read-only secara seragam ("08xxxxxxxxxx").
 * Mengembalikan fallback ('—') jika kosong atau placeholder migrasi lama.
 */
export function formatPhoneDisplay(
  phone?: string | null,
  fallback = '—',
): string {
  const raw = phone?.trim() ?? '';
  if (!raw || PHONE_MIGRATION_PLACEHOLDER.test(raw)) return fallback;
  const normalized = normalizeIndonesianPhone(raw);
  return normalized || fallback;
}

/**
 * Menyiapkan nilai awal input telepon agar selalu bersih & konsisten ("08xxxxxxxxxx").
 */
export function normalizePhoneForInput(phone?: string | null): string {
  const raw = phone?.trim() ?? '';
  if (!raw || PHONE_MIGRATION_PLACEHOLDER.test(raw)) return '';
  return sanitizePhoneInput(normalizeIndonesianPhone(raw));
}

/**
 * Format nomor telepon ke standar internasional WhatsApp "628xxxxxxxxxx".
 */
export function formatPhoneToWA(phone: string): string {
  const normalized = normalizeIndonesianPhone(phone);
  if (normalized.startsWith('0')) {
    return '62' + normalized.slice(1);
  }
  return normalized;
}

export type PhoneValidationResult = {
  valid: boolean;
  normalized?: string;
  errorKey?: 'phoneCharacters' | 'phonePrefixInvalid' | 'phoneMinDigits' | 'phoneMax';
};

/**
 * Memvalidasi nomor HP Indonesia secara konsisten:
 * 1. Karakter hanya digit 0-9 dan opsional '+' di karakter pertama (tanpa spasi/strip/huruf).
 * 2. Harus merupakan nomor seluler Indonesia (diawali 08, +628, 628, atau 8).
 * 3. Panjang digit setelah dinormalisasi harus antara 10 sampai 13 digit.
 */
export function validateIndonesianPhone(phone: string): PhoneValidationResult {
  const trimmed = phone.trim();
  if (!trimmed) {
    return { valid: false, errorKey: 'phoneMinDigits' };
  }

  // Karakter konsisten: hanya angka 0-9 dan opsional '+' di posisi awal
  if (!/^\+?\d+$/.test(trimmed)) {
    return { valid: false, errorKey: 'phoneCharacters' };
  }

  // Cek awalan nomor seluler Indonesia
  const isPrefixValid =
    trimmed.startsWith('08') ||
    trimmed.startsWith('+628') ||
    trimmed.startsWith('628') ||
    trimmed.startsWith('8');

  if (!isPrefixValid) {
    return { valid: false, errorKey: 'phonePrefixInvalid' };
  }

  const normalized = normalizeIndonesianPhone(trimmed);

  // Pastikan hasil normalisasi murni angka
  if (!/^\d+$/.test(normalized)) {
    return { valid: false, errorKey: 'phoneCharacters' };
  }

  // Cek rentang digit nomor seluler Indonesia (10 - 13 digit)
  if (normalized.length < 10) {
    return { valid: false, errorKey: 'phoneMinDigits' };
  }
  if (normalized.length > 13) {
    return { valid: false, errorKey: 'phoneMax' };
  }

  return {
    valid: true,
    normalized,
  };
}

/**
 * Menghasilkan seluruh varian representasi nomor telepon
 * untuk query pencarian di database (mencegah bypass duplikasi data).
 * Contoh: "081234567890" -> ["081234567890", "6281234567890", "+6281234567890"]
 */
export function getPhoneLookupVariants(phone: string): string[] {
  const norm = normalizeIndonesianPhone(phone);
  if (!norm || !norm.startsWith('08')) return [phone.trim()];

  const tail = norm.slice(1);
  return [
    norm,
    `62${tail}`,
    `+62${tail}`,
  ];
}
