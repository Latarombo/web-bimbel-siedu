// Aturan nilai media status pembelajaran. Modul murni (tanpa env/network) supaya
// bisa dites dan dipakai baik di server maupun di validasi action.

export const STATUS_MEDIA_PREFIX = "status/";
export const ALLOWED_PHOTO_EXT = ["jpg", "jpeg", "png", "webp"] as const;
export type PhotoExt = (typeof ALLOWED_PHOTO_EXT)[number];

export function isPhotoExt(value: string): value is PhotoExt {
  return (ALLOWED_PHOTO_EXT as readonly string[]).includes(value);
}

/** Path objek yang kita kelola, mis. status/12/2026-12/abcd.jpg */
export function isStatusMediaPath(value: string): boolean {
  if (!value.startsWith(STATUS_MEDIA_PREFIX)) return false;
  if (value.includes("..") || value.includes("\\")) return false;
  const parts = value.split("/");
  // status/<guruId>/<yyyy-mm>/<file>
  if (parts.length !== 4) return false;
  const [, guruId, bulan, file] = parts;
  if (!/^\d+$/.test(guruId)) return false;
  if (!/^\d{4}-\d{2}$/.test(bulan)) return false;
  if (!/^[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(file)) return false;
  return true;
}

export function isOwnedStatusMediaPath(value: string, guruId: number): boolean {
  if (!isStatusMediaPath(value)) return false;
  return value.split("/")[1] === String(guruId);
}

export function isThemeToken(value: string): boolean {
  return value.startsWith("bg:");
}

/**
 * Nilai media yang boleh disimpan: path objek milik bucket, atau token tema
 * teks `bg:`. Base64 dan URL eksternal ditolak: database kosong, jadi tidak ada
 * data lama yang perlu dipertahankan, dan `img src` eksternal memperluas
 * permukaan (pelacakan pihak ketiga, CSP longgar).
 */
export function isAllowedMediaValue(value: string): boolean {
  return isStatusMediaPath(value) || isThemeToken(value);
}
