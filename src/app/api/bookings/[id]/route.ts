import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { withTransaction } from '@/lib/db';
import { cleanText, readJson, apiError } from '@/lib/http';
import { bookingDateTime, availableSlots } from '@/lib/scheduling';
import { addBookingNotices } from '@/lib/notifications';

export const runtime = 'nodejs';

export async function PATCH(request: Request, context: RouteContext<'/api/bookings/[id]'>) {
  const user = await getCurrentUser();
  if (!user) return apiError('Sign in to manage bookings.', 401);
  const { id } = await context.params;
  const body = await readJson(request);
  if (!body) return apiError('The booking update could not be read.');
  const action = cleanText(body.action, 24);

  try {
    await withTransaction(async (connection) => {
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT b.id, b.provider_id AS providerId, b.service_id AS serviceId,
                b.customer_id AS customerId, b.service_title AS serviceTitle,
                b.provider_name AS providerName, b.status, b.appointment_at AS appointmentAt,
                p.user_id AS providerUserId
           FROM marketplace_bookings b
           JOIN marketplace_providers p ON p.id = b.provider_id
          WHERE b.id = ? LIMIT 1 FOR UPDATE`,
        [id],
      );
      const booking = rows[0];
      if (!booking) throw new Error('BOOKING_NOT_FOUND');

      const isCustomer = String(booking.customerId) === user.id && user.roles.includes('customer');
      const isProvider = String(booking.providerUserId) === user.id && user.roles.includes('provider');
      if (!isCustomer && !isProvider) throw new Error('BOOKING_FORBIDDEN');
      if (['cancelled', 'completed'].includes(String(booking.status))) throw new Error('BOOKING_FINAL');

      if (isCustomer && action === 'cancel') {
        await connection.execute(
          "UPDATE marketplace_bookings SET status = 'cancelled' WHERE id = ? AND customer_id = ?",
          [id, user.id],
        );
        await addBookingNotices(connection, {
          bookingId: id,
          customerId: String(booking.customerId),
          providerUserId: String(booking.providerUserId),
          title: 'Appointment cancelled',
          message: `${booking.serviceTitle} with ${booking.providerName} has been cancelled.`,
        });
        return;
      }

      if (isCustomer && action === 'reschedule') {
        const date = cleanText(body.date, 10);
        const time = cleanText(body.time, 5);
        const appointmentAt = bookingDateTime(date, time);
        if (!appointmentAt) throw new Error('BOOKING_INVALID_TIME');
        await connection.query(
          'SELECT id FROM marketplace_providers WHERE id = ? FOR UPDATE',
          [booking.providerId],
        );
        const slots = await availableSlots(String(booking.serviceId), date, id);
        if (!slots.includes(time)) throw new Error('BOOKING_SLOT_UNAVAILABLE');
        await connection.execute(
          `UPDATE marketplace_bookings SET appointment_at = ?, status = 'confirmed'
            WHERE id = ? AND customer_id = ?`,
          [appointmentAt, id, user.id],
        );
        await addBookingNotices(connection, {
          bookingId: id,
          customerId: String(booking.customerId),
          providerUserId: String(booking.providerUserId),
          title: 'Appointment rescheduled',
          message: `${booking.serviceTitle} with ${booking.providerName} is now booked for ${appointmentAt}.`,
        });
        return;
      }

      if (isProvider && ['confirmed', 'completed', 'cancelled'].includes(action)) {
        if (action === 'completed' && booking.status !== 'confirmed') throw new Error('BOOKING_TRANSITION_INVALID');
        await connection.execute(
          'UPDATE marketplace_bookings SET status = ? WHERE id = ? AND provider_id = ?',
          [action, id, booking.providerId],
        );
        await addBookingNotices(connection, {
          bookingId: id,
          customerId: String(booking.customerId),
          providerUserId: String(booking.providerUserId),
          title: action === 'cancelled' ? 'Appointment cancelled' : action === 'completed' ? 'Appointment completed' : 'Appointment confirmed',
          message: action === 'cancelled'
            ? `${booking.serviceTitle} with ${booking.providerName} has been cancelled by the provider.`
            : action === 'completed'
              ? `${booking.serviceTitle} with ${booking.providerName} has been marked complete.`
              : `${booking.serviceTitle} with ${booking.providerName} has been confirmed.`,
        });
        return;
      }
      throw new Error('BOOKING_ACTION_NOT_ALLOWED');
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const reason = error instanceof Error ? error.message : '';
    if (reason === 'BOOKING_NOT_FOUND') return apiError('Booking not found.', 404);
    if (reason === 'BOOKING_FORBIDDEN') return apiError('You do not have access to this booking.', 403);
    if (reason === 'BOOKING_SLOT_UNAVAILABLE') return apiError('That time is no longer available. Choose another slot.', 409);
    if (reason === 'BOOKING_INVALID_TIME') return apiError('Choose a valid appointment date and time.');
    if (reason === 'BOOKING_FINAL' || reason === 'BOOKING_TRANSITION_INVALID' || reason === 'BOOKING_ACTION_NOT_ALLOWED') {
      return apiError('That booking can no longer be updated in this way.', 409);
    }
    return apiError('The booking update could not be saved. Please try again.', 500);
  }
}
