import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { database } from '@/lib/db';
import { availableSlots } from '@/lib/scheduling';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const serviceSlug = request.nextUrl.searchParams.get('service')?.slice(0, 150) ?? '';
  const date = request.nextUrl.searchParams.get('date') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !serviceSlug) {
    return NextResponse.json({ slots: [] });
  }
  const db = await database();
  const [services] = await db.query<RowDataPacket[]>(
    'SELECT id FROM marketplace_services WHERE slug = ? AND is_active = 1 LIMIT 1',
    [serviceSlug],
  );
  if (!services[0]) return NextResponse.json({ slots: [] });
  const slots = await availableSlots(String(services[0].id), date);
  return NextResponse.json({ slots });
}
