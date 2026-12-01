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
    headers: { 'content-type': 'image/jpeg' },
    body: blob,
  });
  if (!put.ok) throw new Error('upload_failed');
  return target.path;
}

/** data: URL hasil kompresi klien -> blob -> storage, mengembalikan path. */
export async function uploadStatusDataUrl(dataUrl: string): Promise<string> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return uploadStatusPhoto(blob);
}
