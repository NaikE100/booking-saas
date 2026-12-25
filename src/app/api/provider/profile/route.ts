import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database } from '@/lib/db';
import { cleanText, readJson, validImagePath, apiError } from '@/lib/http';
import { slugify } from '@/lib/domain';
import { providerOwnsMedia } from '@/lib/media';

export const runtime = 'nodejs';

export async function GET() {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, slug, business_name AS businessName, category_slug AS categorySlug,
            description, location, city, timezone, contact_phone AS contactPhone,
            image_url AS imageUrl
       FROM marketplace_providers WHERE user_id = ? LIMIT 1`,
    [user.id],
  );
  return NextResponse.json({ profile: rows[0] ?? null });
}

export async function POST(request: Request) {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const body = await readJson(request);
  if (!body) return apiError('Check the provider profile fields and try again.');

  const businessName = cleanText(body.businessName, 160);
  const categorySlug = cleanText(body.categorySlug, 64);
  const description = cleanText(body.description, 4000);
  const location = cleanText(body.location, 160);
  const city = cleanText(body.city, 120);
  const timezone = cleanText(body.timezone, 64) || 'Africa/Johannesburg';
  const contactPhone = cleanText(body.contactPhone, 40);
  const imageUrl = body.imageUrl ? validImagePath(body.imageUrl) : null;
  if (body.imageUrl && !imageUrl) return apiError('Upload your logo again before saving.');
  if (businessName.length < 2 || !categorySlug || !description || !location || !city) {
    return apiError('Add your business name, category, description and location.');
  }

  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    return apiError('Choose a valid time zone.');
  }

  const db = await database();
  const [categories] = await db.query<RowDataPacket[]>(
    'SELECT slug FROM marketplace_categories WHERE slug = ? LIMIT 1',
    [categorySlug],
  );
  if (!categories.length) return apiError('Choose one of the available service categories.');

  const [existing] = await db.query<RowDataPacket[]>(
    'SELECT id, slug, category_slug AS categorySlug FROM marketplace_providers WHERE user_id = ? LIMIT 1',
    [user.id],
  );
  if (existing[0]) {
    if (imageUrl && !(await providerOwnsMedia(String(existing[0].id), imageUrl, 'logo'))) {
      return apiError('Upload your logo from this provider account before saving it.');
    }
    await db.execute(
      `UPDATE marketplace_providers
          SET category_slug = ?, business_name = ?, description = ?, location = ?, city = ?,
              timezone = ?, contact_phone = ?, image_url = COALESCE(?, image_url)
        WHERE user_id = ?`,
      [categorySlug, businessName, description, location, city, timezone, contactPhone, imageUrl, user.id],
    );
    if (String(existing[0].categorySlug) !== categorySlug) {
      await db.execute('UPDATE marketplace_services SET category_slug = ? WHERE provider_id = ?', [categorySlug, existing[0].id]);
    }
    return NextResponse.json({ ok: true, profile: { ...body, id: existing[0].id, slug: existing[0].slug } });
  }

  const id = randomUUID();
  const slug = `${slugify(businessName)}-${randomUUID().slice(0, 6)}`;
  await db.execute(
    `INSERT INTO marketplace_providers
      (id, user_id, category_slug, slug, business_name, description, location, city, timezone, contact_phone, image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, user.id, categorySlug, slug, businessName, description, location, city, timezone, contactPhone, imageUrl],
  );

  return NextResponse.json({
    ok: true,
    profile: { id, slug, businessName, categorySlug, description, location, city, timezone, contactPhone, imageUrl },
  }, { status: 201 });
}
