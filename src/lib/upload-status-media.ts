'use client';

// Unggah satu foto status ke Supabase Storage lewat signed upload URL.
// Byte gambar dikirim langsung dari browser ke storage, tidak lewat server kita.
export async function uploadStatusPhoto(blob: Blob): Promise<string> {
  const signRes = await fetch('/api/status-media/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ext: 'jpg' }),
  });
  if (!signRes.ok) {
    throw new Error(
      signRes.status === 503 ? 'storage_not_configured' : 'sign_failed',
    );
  }
  const target = (await signRes.json()) as {
    path?: string;
    uploadUrl?: string;
  };
  if (!target.path || !target.uploadUrl) throw new Error('sign_incomplete');

  const put = await fetch(target.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': blob.type || 'image/jpeg' },
    body: blob,
  });
  if (!put.ok) throw new Error('upload_failed');
  return target.path;
}

/**
 * data: URL -> Blob tanpa lewat fetch().
 * fetch('data:...') diblokir CSP `connect-src` (tidak ada skema `data:`),
 * sehingga unggahan foto selalu gagal sebelum menyentuh endpoint sign.
 */
function dataUrlToBlob(dataUrl: string): Blob {
  const koma = dataUrl.indexOf(',');
  if (koma < 0) throw new Error('invalid_data_url');
  const header = dataUrl.slice(0, koma);
  const isi = dataUrl.slice(koma + 1);
  const mime = /^data:([^;,]+)/i.exec(header)?.[1] || 'image/jpeg';

  if (!/;base64/i.test(header)) {
    return new Blob([decodeURIComponent(isi)], { type: mime });
  }

  const biner = atob(isi);
  const bytes = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** data: URL hasil kompresi klien -> blob -> storage, mengembalikan path. */
export async function uploadStatusDataUrl(dataUrl: string): Promise<string> {
  return uploadStatusPhoto(dataUrlToBlob(dataUrl));
}
