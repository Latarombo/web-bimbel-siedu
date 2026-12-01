// Deteksi apakah kolom `users.password` menyimpan hash bcrypt asli atau
// sentinel acak (mis. UUID untuk akun Google OAuth yang belum set password).
const BCRYPT_HASH_RE = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

// Hash bcrypt valid untuk perbandingan waktu konstan agar timing login tidak
// membocorkan keberadaan akun maupun status OAuth-only.
export const DUMMY_BCRYPT_HASH =
    '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export function hasPasswordHash(stored: string | null | undefined): boolean {
    return typeof stored === 'string' && BCRYPT_HASH_RE.test(stored);
}
