/**
 * Utilitas sanitasi input angka & digit secara real-time di UI.
 * Mencegah huruf/karakter liar dan membatasi panjang digit yang diketik
 * (termasuk menggantikan keterbatasan HTML <input type="number"> yang mengabaikan maxLength).
 */

/**
 * Hanya mengizinkan digit 0-9 dengan batas panjang maksimum tertentu.
 */
export function sanitizeIntegerDigits(raw: string, maxDigits: number): string {
  return raw.replace(/\D/g, '').slice(0, maxDigits);
}

/**
 * Hanya mengizinkan angka desimal non-negatif (0-9 dan maks satu titik desimal).
 * Koma otomatis diubah ke titik agar nyaman pada keyboard seluler Indonesia.
 */
export function sanitizeDecimalDigits(
  raw: string,
  maxIntDigits: number,
  maxDecimals = 2,
): string {
  const normalized = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  if (!normalized) return '';

  const dotIdx = normalized.indexOf('.');
  if (dotIdx === -1) {
    return normalized.slice(0, maxIntDigits);
  }

  const intPart = normalized.slice(0, dotIdx).slice(0, maxIntDigits);
  const decPart = normalized
    .slice(dotIdx + 1)
    .replace(/\./g, '')
    .slice(0, maxDecimals);

  return `${intPart}.${decPart}`;
}
