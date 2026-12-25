import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database } from '@/lib/db';
import { apiError, cleanText, readJson, validImagePath } from '@/lib/http';
import { getProviderForUser } from '@/lib/provider';
import { slugify } from '@/lib/domain';
import { providerOwnsMedia } from '@/lib/media';

export const runtime = 'nodejs';

export async function GET() {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return NextResponse.json({ services: [] });
  const db = await database();
  const [services] = await db.query<RowDataPacket[]>(
    `SELECT id, slug, title, description, price_zar AS priceZar,
            duration_mins AS durationMins, image_url AS imageUrl, is_active AS isActive
       FROM marketplace_services WHERE provider_id = ? ORDER BY created_at DESC`,
    [provider.id],
  );
  return NextResponse.json({ services });
}

export async function POST(request: Request) {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return apiError('Save your business profile before adding services.', 409);
  const body = await readJson(request);
  if (!body) return apiError('Check the service details and try again.');

  const title = cleanText(body.title, 160);
  const description = cleanText(body.description, 3000);
  const price = Number(body.price);
  const duration = Number(body.durationMins);
  const imageUrl = body.imageUrl ? validImagePath(body.imageUrl) : null;
  if (title.length < 2 || description.length < 8) return apiError('Add a service name and a short description.');
  if (!Number.isFinite(price) || price <= 0 || price > 100000) return apiError('Enter a valid price in South African rand.');
  if (!Number.isInteger(duration) || duration < 15 || duration > 480) return apiError('Choose a duration from 15 minutes to 8 hours.');
  if (body.imageUrl && !imageUrl) return apiError('Upload the service photo again before saving.');
  if (imageUrl && !(await providerOwnsMedia(provider.id, imageUrl, 'service'))) {
    return apiError('Upload the service photo from this provider account before saving it.');
  }

  const id = randomUUID();
  const slug = `${slugify(title)}-${randomUUID().slice(0, 6)}`;
  const db = await database();
  await db.execute(
    `INSERT INTO marketplace_services
      (id, provider_id, category_slug, slug, title, description, price_zar, duration_mins, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, provider.id, provider.categorySlug, slug, title, description, price, duration, imageUrl],
  );
  return NextResponse.json({ ok: true, service: { id, slug, title, description, priceZar: price, durationMins: duration, imageUrl } }, { status: 201 });
}
