import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database } from '@/lib/db';
import { apiError, cleanText } from '@/lib/http';
import { getProviderForUser } from '@/lib/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const imageTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function isAllowedImage(bytes: Uint8Array, type: string): boolean {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (type === 'image/webp') {
    return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  }
  return false;
}

export async function POST(request: Request) {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to upload images.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return apiError('Save your business profile before uploading images.', 409);

  const form = await request.formData();
  const file = form.get('file');
  if (!(file instanceof File)) return apiError('Choose an image file to upload.');
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return apiError('Images must be smaller than 8 MB.');
  const extension = imageTypes.get(file.type);
  if (!extension) return apiError('Use a JPEG, PNG or WebP image.');
  const mediaKind = form.get('kind');
  const kind = mediaKind === 'logo' || mediaKind === 'service' ? mediaKind : 'portfolio';
  const altText = cleanText(form.get('altText'), 240);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isAllowedImage(bytes, file.type)) return apiError('The file content does not match the selected image type.');

  const baseUrl = process.env.MANUS_API_URL;
  const apiKey = process.env.MANUS_API_KEY || process.env.BUILT_IN_FORGE_API_KEY;
  if (!baseUrl || !apiKey) return apiError('Managed project storage is not available in this runtime.', 503);

  const key = `providers/${provider.id}/${randomUUID()}.${extension}`;
  const presignUrl = new URL('/v1/storage/presign/put', baseUrl);
  presignUrl.searchParams.set('path', key);
  try {
    const signedResponse = await fetch(presignUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    const signedResult = await signedResponse.json() as { url?: string; error?: string };
    if (!signedResponse.ok || !signedResult.url) {
      return apiError('Managed storage could not prepare this upload. Try again shortly.', 502);
    }
    const uploadResponse = await fetch(signedResult.url, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: bytes,
    });
    if (!uploadResponse.ok) return apiError('Managed storage could not save this image. Try again.', 502);

    const db = await database();
    const storagePath = `/manus-storage/${key}`;
    await db.execute(
      `INSERT INTO marketplace_provider_media (id, provider_id, storage_key, media_kind, alt_text)
       VALUES (?, ?, ?, ?, ?)`,
      [randomUUID(), provider.id, key, kind, altText],
    );
    if (kind === 'logo') {
      await db.execute('UPDATE marketplace_providers SET image_url = ? WHERE id = ? AND user_id = ?', [storagePath, provider.id, user.id]);
    }
    return NextResponse.json({ ok: true, path: storagePath, kind }, { status: 201 });
  } catch {
    return apiError('The image upload could not be completed. Try again.', 502);
  }
}
