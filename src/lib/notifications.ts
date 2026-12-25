import 'server-only';

import { randomUUID } from 'node:crypto';
import type { PoolConnection } from 'mysql2/promise';

export async function addBookingNotices(
  connection: PoolConnection,
  input: {
    bookingId: string;
    customerId: string;
    providerUserId: string;
    title: string;
    message: string;
  },
): Promise<void> {
  await connection.execute(
    `INSERT INTO marketplace_notifications (id, user_id, booking_id, title, message)
     VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
    [
      randomUUID(), input.customerId, input.bookingId, input.title, input.message,
      randomUUID(), input.providerUserId, input.bookingId, input.title, input.message,
    ],
  );
}
