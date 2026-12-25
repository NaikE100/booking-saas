import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { database } from '@/lib/db';
import { apiError, readJson } from '@/lib/http';

export const runtime = 'nodejs';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError('Sign in to view your notifications.', 401);
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, title, message,
            DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt,
            DATE_FORMAT(read_at, '%Y-%m-%d %H:%i:%s') AS readAt
       FROM marketplace_notifications WHERE user_id = ?
      ORDER BY created_at DESC LIMIT 50`,
    [user.id],
  );
  return NextResponse.json({ notifications: rows });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError('Sign in to update your notifications.', 401);
  const body = await readJson(request);
  if (!body) return apiError('The notification update could not be read.');
  const db = await database();
  if (body.all === true) {
    await db.execute(
      'UPDATE marketplace_notifications SET read_at = UTC_TIMESTAMP() WHERE user_id = ? AND read_at IS NULL',
      [user.id],
    );
  } else if (typeof body.id === 'string' && body.id.length <= 36) {
    await db.execute(
      'UPDATE marketplace_notifications SET read_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ? AND read_at IS NULL',
      [body.id, user.id],
    );
  } else {
    return apiError('Choose a notification to mark as read.');
  }
  return NextResponse.json({ ok: true });
}
