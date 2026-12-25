import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database, withTransaction } from '@/lib/db';
import { apiError, readJson } from '@/lib/http';
import { getProviderForUser } from '@/lib/provider';
import { serializeAvailability } from '@/lib/serializers';
import { WEEKDAYS } from '@/lib/domain';

export const runtime = 'nodejs';

export async function GET() {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return NextResponse.json({ days: [] });
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT weekday, start_time AS startTime, end_time AS endTime, is_open AS isOpen
       FROM marketplace_provider_availability WHERE provider_id = ?`,
    [provider.id],
  );
  return NextResponse.json({ days: serializeAvailability(rows) });
}

export async function PUT(request: Request) {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) return apiError('Save your business profile before setting availability.', 409);
  const body = await readJson(request);
  if (!body || !Array.isArray(body.days) || body.days.length !== 7) {
    return apiError('Set an opening schedule for each day of the week.');
  }

  const days = body.days.map((entry, index) => {
    if (!entry || typeof entry !== 'object') return null;
    const value = entry as Record<string, unknown>;
    const weekday = Number(value.weekday);
    const isOpen = value.isOpen === true;
    const startTime = typeof value.startTime === 'string' ? value.startTime : '';
    const endTime = typeof value.endTime === 'string' ? value.endTime : '';
    if (weekday !== index || weekday < 0 || weekday > 6) return null;
    if (isOpen && (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || startTime >= endTime)) return null;
    return { weekday, isOpen, startTime: isOpen ? startTime : null, endTime: isOpen ? endTime : null };
  });
  if (days.some((day) => !day)) return apiError('Use valid opening and closing times for each open day.');

  await withTransaction(async (connection) => {
    for (const day of days as Array<{ weekday: number; isOpen: boolean; startTime: string | null; endTime: string | null }>) {
      await connection.execute(
        `INSERT INTO marketplace_provider_availability (provider_id, weekday, start_time, end_time, is_open)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE start_time = VALUES(start_time), end_time = VALUES(end_time), is_open = VALUES(is_open)`,
        [provider.id, day.weekday, day.startTime, day.endTime, day.isOpen ? 1 : 0],
      );
    }
  });
  return NextResponse.json({ ok: true, days: WEEKDAYS.length });
}
