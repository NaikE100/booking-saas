import 'server-only';

import type { RowDataPacket } from 'mysql2/promise';
import { database } from '@/lib/db';

export interface ProviderRecord {
  id: string;
  userId: string;
  slug: string;
  businessName: string;
  categorySlug: string;
}

export async function getProviderForUser(userId: string): Promise<ProviderRecord | null> {
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, user_id AS userId, slug, business_name AS businessName,
            category_slug AS categorySlug
       FROM marketplace_providers WHERE user_id = ? LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.userId),
    slug: String(row.slug),
    businessName: String(row.businessName),
    categorySlug: String(row.categorySlug),
  };
}
