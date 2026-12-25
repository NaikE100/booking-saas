import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database } from '@/lib/db';
import { apiError } from '@/lib/http';
import type { ProviderScheduleItem } from '@/lib/domain';
import { getProviderForUser } from '@/lib/provider';
import { emptyProviderAnalytics, loadProviderAnalytics, providerAnalyticsWindow } from '@/lib/provider-analytics';
import { serializeAvailability } from '@/lib/serializers';

export const runtime = 'nodejs';

export async function GET() {
  const user = await requireRole('provider');
  if (!user) return apiError('Sign in with a provider account to continue.', 401);
  const provider = await getProviderForUser(user.id);
  if (!provider) {
    return NextResponse.json({ profile: null, services: [], days: [], bookings: [], notifications: [], analytics: null, upcomingSchedule: [] });
  }

  const db = await database();
  const [[profiles], [services], [days], [notifications]] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT p.id, p.slug, p.business_name AS businessName, p.category_slug AS categorySlug,
              p.description, p.location, p.city, p.timezone, p.contact_phone AS contactPhone,
              p.image_url AS imageUrl, c.name AS categoryName
         FROM marketplace_providers p
         JOIN marketplace_categories c ON c.slug = p.category_slug
        WHERE p.id = ? AND p.user_id = ? LIMIT 1`,
      [provider.id, user.id],
    ),
    db.query<RowDataPacket[]>(
      `SELECT id, slug, title, description, price_zar AS priceZar,
              duration_mins AS durationMins, image_url AS imageUrl, is_active AS isActive
         FROM marketplace_services WHERE provider_id = ? ORDER BY created_at DESC`,
      [provider.id],
    ),
    db.query<RowDataPacket[]>(
      `SELECT weekday, start_time AS startTime, end_time AS endTime, is_open AS isOpen
         FROM marketplace_provider_availability WHERE provider_id = ?`,
      [provider.id],
    ),
    db.query<RowDataPacket[]>(
      `SELECT id, title, message,
              DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS createdAt, read_at AS readAt
         FROM marketplace_notifications
        WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`,
      [user.id],
    ),
  ]);

  const profile = profiles[0] ?? null;
  if (!profile) {
    return NextResponse.json({ profile: null, services, days: serializeAvailability(days), bookings: [], notifications, analytics: null, upcomingSchedule: [] });
  }

  const timezone = String(profile.timezone || 'Africa/Johannesburg');
  const window = providerAnalyticsWindow(timezone);
  const [[bookings], analytics] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT b.id, b.service_id AS serviceId, b.service_title AS serviceTitle,
              b.customer_name AS customerName, b.customer_email AS customerEmail,
              DATE_FORMAT(b.appointment_at, '%Y-%m-%d %H:%i:%s') AS appointmentAt,
              b.duration_mins AS durationMins, b.price_zar AS priceZar, b.status, b.notes
         FROM marketplace_bookings b
        WHERE b.provider_id = ? AND b.status IN ('pending', 'confirmed') AND b.appointment_at >= ?
        ORDER BY b.appointment_at ASC LIMIT 100`,
      [provider.id, window.now],
    ),
    loadProviderAnalytics(db, provider.id, timezone),
  ]);

  const scheduleEnd = `${window.sevenDaysEnd} 00:00:00`;
  const upcomingSchedule: ProviderScheduleItem[] = bookings
    .filter((row) => String(row.appointmentAt) < scheduleEnd)
    .slice(0, 8)
    .map((row) => ({
      id: String(row.id),
      serviceTitle: String(row.serviceTitle),
      customerName: String(row.customerName),
      appointmentAt: String(row.appointmentAt),
      durationMins: Number(row.durationMins),
      priceZar: Number(row.priceZar),
      status: row.status === 'pending' ? 'pending' : 'confirmed',
    }));

  return NextResponse.json({
    profile,
    services,
    days: serializeAvailability(days),
    bookings,
    notifications,
    analytics: analytics ?? emptyProviderAnalytics(timezone),
    upcomingSchedule,
  });
}
