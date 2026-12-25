import type { RowDataPacket } from 'mysql2/promise';
import type { AvailabilityDay, BookingRecord } from '@/lib/domain';
import { WEEKDAYS } from '@/lib/domain';

export function serializeBooking(row: RowDataPacket): BookingRecord {
  return {
    id: String(row.id),
    providerId: String(row.providerId),
    providerSlug: String(row.providerSlug),
    serviceId: String(row.serviceId),
    serviceSlug: String(row.serviceSlug),
    customerId: String(row.customerId),
    serviceTitle: String(row.serviceTitle),
    providerName: String(row.providerName),
    priceZar: Number(row.priceZar),
    durationMins: Number(row.durationMins),
    customerName: String(row.customerName),
    customerEmail: row.customerEmail ? String(row.customerEmail) : null,
    appointmentAt: String(row.appointmentAt),
    status: String(row.status) as BookingRecord['status'],
    notes: String(row.notes ?? ''),
  };
}

export function serializeAvailability(rows: RowDataPacket[]): AvailabilityDay[] {
  const byWeekday = new Map<number, RowDataPacket>(rows.map((row) => [Number(row.weekday), row]));
  return WEEKDAYS.map((_, weekday) => {
    const row = byWeekday.get(weekday);
    return {
      weekday,
      isOpen: Boolean(row?.isOpen),
      startTime: row?.startTime ? String(row.startTime).slice(0, 5) : '09:00',
      endTime: row?.endTime ? String(row.endTime).slice(0, 5) : '17:00',
    };
  });
}
