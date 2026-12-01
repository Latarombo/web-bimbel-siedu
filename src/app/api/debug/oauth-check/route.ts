import { NextResponse } from 'next/server';

// Diagnostik sementara: uji kredensial Google OAuth yang dipakai runtime
// produksi tanpa membocorkan nilainya. Hapus setelah masalah selesai.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const clientId = process.env.AUTH_GOOGLE_ID ?? '';
  const clientSecret = process.env.AUTH_GOOGLE_SECRET ?? '';
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code: 'invalid',
    grant_type: 'authorization_code',
    redirect_uri: 'https://siedu.my.id/api/auth/callback/google',
  });

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await r.json().catch(() => ({}))) as {
    error?: string;
    error_description?: string;
  };

  return NextResponse.json({
    status: r.status,
    error: json.error ?? null,
    description: json.error_description ?? null,
    clientIdTail: clientId.slice(-24),
    clientIdLen: clientId.length,
    secretLen: clientSecret.length,
  });
}
