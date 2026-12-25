import 'server-only';

import type { RowDataPacket } from 'mysql2/promise';
import { database } from '@/lib/db';

export type ProviderMediaKind = 'logo' | 'service' | 'portfolio';

export async function providerOwnsMedia(
  providerId: string,
  storagePath: string,
  kind: ProviderMediaKind,
): Promise<boolean> {
  const prefix = '/manus-storage/';
  if (!storagePath.startsWith(prefix) || storagePath.includes('..')) return false;
  const key = storagePath.slice(prefix.length);
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id FROM marketplace_provider_media
      WHERE provider_id = ? AND storage_key = ? AND media_kind = ? LIMIT 1`,
    [providerId, key, kind],
  );
  return rows.length > 0;
}
