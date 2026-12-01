// Klien Supabase Storage (server-only). Memakai REST + fetch, tanpa SDK,
// supaya bundle tidak bertambah dan kunci service tetap di server.
// Foto status pembelajaran: bucket privat, upload lewat signed upload URL,
// render lewat signed URL berumur pendek.

import { randomUUID } from "node:crypto";
import {
  isStatusMediaPath,
  type PhotoExt,
} from "./status-media";

const DEFAULT_BUCKET = "status-media";
const SIGN_TTL_SECONDS = 6 * 60 * 60;

function projectUrl(): string {
  const raw =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";
  return raw.replace(/\/+$/, "");
}

function serviceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
}

export function storageBucket(): string {
  return process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_BUCKET;
}

export function storageConfigured(): boolean {
  return projectUrl().length > 0 && serviceKey().length > 0;
}

function apiBase(): string {
  return `${projectUrl()}/storage/v1`;
}

function authHeaders(): Record<string, string> {
  const key = serviceKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };
}

function absoluteSignedPath(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `${apiBase()}${value.startsWith("/") ? "" : "/"}${value}`;
}

/** Path objek untuk foto baru milik guru tertentu. */
export function newStatusMediaPath(guruId: number, ext: PhotoExt): string {
  const now = new Date();
  const bulan = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `status/${guruId}/${bulan}/${randomUUID()}.${ext}`;
}

type UploadTarget = { uploadUrl: string; token?: string };

/**
 * Minta signed upload URL. Browser memakai URL ini untuk PUT file langsung
 * ke Supabase, jadi byte gambar tidak melewati server aplikasi.
 */
export async function createSignedUploadUrl(
  path: string,
): Promise<UploadTarget | null> {
  if (!storageConfigured() || !isStatusMediaPath(path)) return null;
  const bucket = storageBucket();
  try {
    const res = await fetch(
      `${apiBase()}/object/upload/sign/${bucket}/${path}`,
      {
        method: "POST",
        headers: { ...authHeaders(), "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) {
      console.warn("[storage] gagal membuat signed upload URL", res.status);
      return null;
    }
    const data = (await res.json()) as { url?: string; token?: string };
    if (!data.url) return null;
    return { uploadUrl: absoluteSignedPath(data.url), token: data.token };
  } catch (e) {
    console.warn(
      "[storage] error signed upload",
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}

/**
 * Tukar banyak path menjadi signed URL dalam satu batch (maks 100 per panggilan).
 * Path yang gagal tidak dikembalikan.
 */
export async function signPaths(
  paths: readonly string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!storageConfigured()) return out;

  const unique = [...new Set(paths.filter(isStatusMediaPath))];
  if (unique.length === 0) return out;

  const bucket = storageBucket();
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 100) {
    chunks.push(unique.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    try {
      const res = await fetch(`${apiBase()}/object/sign/${bucket}`, {
        method: "POST",
        headers: { ...authHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ expiresIn: SIGN_TTL_SECONDS, paths: chunk }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.warn("[storage] gagal menandatangani media", res.status);
        continue;
      }
      const data = (await res.json()) as Array<{
        path?: string;
        signedURL?: string;
        error?: string | null;
      }>;
      for (const item of data) {
        if (item.path && item.signedURL) {
          out.set(item.path, absoluteSignedPath(item.signedURL));
        }
      }
    } catch (e) {
      console.warn(
        "[storage] error sign batch",
        e instanceof Error ? e.message : e,
      );
    }
  }
  return out;
}

/** Metadata objek (mimetype + ukuran) lewat endpoint list bucket. */
export async function objectInfo(
  path: string,
): Promise<{ contentType: string; size: number } | null> {
  if (!storageConfigured() || !isStatusMediaPath(path)) return null;
  const bucket = storageBucket();
  const bagian = path.split("/");
  const nama = bagian.pop() ?? "";
  const prefix = bagian.join("/");
  try {
    const res = await fetch(`${apiBase()}/object/list/${bucket}`, {
      method: "POST",
      headers: { ...authHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ prefix, limit: 100, offset: 0, search: nama }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.warn("[storage] gagal membaca metadata objek", res.status);
      return null;
    }
    const items = (await res.json()) as Array<{
      name?: string;
      metadata?: { size?: number; mimetype?: string };
    }>;
    const item = items.find((i) => i.name === nama);
    if (!item) return null;
    return {
      contentType: String(item.metadata?.mimetype ?? ""),
      size: Number(item.metadata?.size ?? 0),
    };
  } catch (e) {
    console.warn(
      "[storage] error metadata objek",
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}

/** Hapus objek storage (dipakai saat retensi). */
export async function deleteObjects(paths: readonly string[]): Promise<number> {
  if (!storageConfigured()) return 0;
  const unique = [...new Set(paths.filter(isStatusMediaPath))];
  if (unique.length === 0) return 0;

  let deleted = 0;
  const bucket = storageBucket();
  for (let i = 0; i < unique.length; i += 100) {
    const prefixes = unique.slice(i, i + 100);
    try {
      const res = await fetch(`${apiBase()}/object/${bucket}`, {
        method: "DELETE",
        headers: { ...authHeaders(), "content-type": "application/json" },
        body: JSON.stringify({ prefixes }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.warn("[storage] gagal menghapus objek", res.status);
        continue;
      }
      const data = (await res.json().catch(() => [])) as Array<{
        name?: string;
      }>;
      deleted += Array.isArray(data) ? data.length : 0;
    } catch (e) {
      console.warn(
        "[storage] error hapus objek",
        e instanceof Error ? e.message : e,
      );
    }
  }
  return deleted;
}
