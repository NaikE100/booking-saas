import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database } from '@/lib/db';
import { apiError, cleanText, readJson, validImagePath } from '@/lib/http';
import { getProviderForUser } from '@/lib/provider';
import { providerOwnsMedia } from '@/lib/media';

export const runtime = 'nodejs';

export async function PATCH(request: Request, context: RouteContext<'/api/provider/services/[id]'>) {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return apiError('Create your provider profile first.', 409);
  const { id } = await context.params;
  const body = await readJson(request);
  if (!body) return apiError('Check the service update and try again.');

  const db = await database();
  const [found] = await db.query<Array<{ id: string } & import('mysql2/promise').RowDataPacket>>(
    'SELECT id FROM marketplace_services WHERE id = ? AND provider_id = ? LIMIT 1',
    [id, provider.id],
  );
  if (!found.length) return apiError('That service does not belong to your provider account.', 404);

  if (body.isActive === false) {
    await db.execute('UPDATE marketplace_services SET is_active = 0 WHERE id = ? AND provider_id = ?', [id, provider.id]);
    return NextResponse.json({ ok: true, isActive: false });
  }
  const title = cleanText(body.title, 160);
  const description = cleanText(body.description, 3000);
  const price = Number(body.price);
  const duration = Number(body.durationMins);
  const imageUrl = body.imageUrl ? validImagePath(body.imageUrl) : null;
  if (title.length < 2 || description.length < 8 || !Number.isFinite(price) || price <= 0 || price > 100000 || !Number.isInteger(duration) || duration < 15 || duration > 480) {
    return apiError('Enter a service name, description, valid price and duration.');
  }
  if (body.imageUrl && !imageUrl) return apiError('Upload the service photo again before saving.');
  if (imageUrl && !(await providerOwnsMedia(provider.id, imageUrl, 'service'))) {
    return apiError('Upload the service photo from this provider account before saving it.');
  }
  await db.execute(
    `UPDATE marketplace_services
        SET title = ?, description = ?, price_zar = ?, duration_mins = ?,
            image_url = COALESCE(?, image_url), is_active = 1
      WHERE id = ? AND provider_id = ?`,
    [title, description, price, duration, imageUrl, id, provider.id],
  );
  return NextResponse.json({ ok: true, isActive: true });
}
