import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { database, withTransaction } from '@/lib/db';
import { cleanText, readJson, apiError } from '@/lib/http';
import { bookingDateTime, availableSlots } from '@/lib/scheduling';
import { addBookingNotices } from '@/lib/notifications';
import { serializeBooking } from '@/lib/serializers';

export const runtime = 'nodejs';

const bookingSelect = `SELECT b.id, b.provider_id AS providerId, b.service_id AS serviceId,
       s.slug AS serviceSlug,
       p.slug AS providerSlug,
       b.customer_id AS customerId, b.service_title AS serviceTitle, b.provider_name AS providerName,
       b.price_zar AS priceZar, b.duration_mins AS durationMins, b.customer_name AS customerName,
       b.customer_email AS customerEmail,
       DATE_FORMAT(b.appointment_at, '%Y-%m-%d %H:%i:%s') AS appointmentAt,
       b.status, b.notes`;

export async function GET() {
  const user = await requireRole('customer');
  if (!user) return apiError('Sign in with a customer account to view bookings.', 401);
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `${bookingSelect} FROM marketplace_bookings b
        JOIN marketplace_services s ON s.id = b.service_id
        JOIN marketplace_providers p ON p.id = b.provider_id
      WHERE b.customer_id = ? ORDER BY b.appointment_at DESC LIMIT 100`,
    [user.id],
  );
  return NextResponse.json({ bookings: rows.map(serializeBooking) });
}

export async function POST(request: Request) {
  const user = await requireRole('customer');
  if (!user) return apiError('Sign in with a customer account before booking.', 401);
  const body = await readJson(request);
  if (!body) return apiError('Choose an appointment time and try again.');
  const serviceSlug = cleanText(body.serviceSlug, 150);
  const date = cleanText(body.date, 10);
  const time = cleanText(body.time, 5);
  const appointmentAt = bookingDateTime(date, time);
  const notes = cleanText(body.notes, 500);
  if (!serviceSlug || !appointmentAt) return apiError('Choose a valid appointment date and time.');

  const db = await database();
  const [services] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.provider_id AS providerId, s.title, s.price_zar AS priceZar,
            s.duration_mins AS durationMins, p.business_name AS providerName,
            p.user_id AS providerUserId
       FROM marketplace_services s
       JOIN marketplace_providers p ON p.id = s.provider_id
      WHERE s.slug = ? AND s.is_active = 1 AND p.is_active = 1 LIMIT 1`,
    [serviceSlug],
  );
  const service = services[0];
  if (!service) return apiError('This service is not currently available.', 404);

  try {
    const bookingId = randomUUID();
    const customerName = user.fullName || user.email?.split('@')[0] || 'Customer';
    const result = await withTransaction(async (connection) => {
      await connection.query(
        'SELECT id FROM marketplace_providers WHERE id = ? FOR UPDATE',
        [service.providerId],
      );
      const slots = await availableSlots(String(service.id), date);
      if (!slots.includes(time)) throw new Error('BOOKING_SLOT_UNAVAILABLE');

      await connection.execute(
        `INSERT INTO marketplace_bookings
          (id, provider_id, service_id, customer_id, service_title, provider_name,
           price_zar, duration_mins, customer_name, customer_email, appointment_at, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
        [
          bookingId,
          service.providerId,
          service.id,
          user.id,
          service.title,
          service.providerName,
          Number(service.priceZar),
          Number(service.durationMins),
          customerName,
          user.email,
          appointmentAt,
          notes,
        ],
      );
      await addBookingNotices(connection, {
        bookingId,
        customerId: user.id,
        providerUserId: String(service.providerUserId),
        title: 'Appointment confirmed',
        message: `${service.title} at ${service.providerName} is booked for ${appointmentAt}.`,
      });
      return { id: bookingId };
    });
    return NextResponse.json({ ok: true, bookingId: result.id }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === 'BOOKING_SLOT_UNAVAILABLE') {
      return apiError('That time has just been taken. Choose another available slot.', 409);
    }
    return apiError('The booking could not be completed. Please try again.', 500);
  }
}
