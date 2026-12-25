import 'server-only';

import type { RowDataPacket } from 'mysql2/promise';
import { database } from '@/lib/db';
import { safeLocalDateTime, timeStringToMinutes } from '@/lib/domain';

export interface SlotContext {
  providerId: string;
  serviceId: string;
  serviceTitle: string;
  providerName: string;
  priceZar: number;
  durationMins: number;
  customerName: string;
}

function clock(value: string): string {
  return value.slice(0, 5);
}

function zonedClock(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
}

export async function availableSlots(
  serviceId: string,
  date: string,
  excludeBookingId?: string,
): Promise<string[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !safeLocalDateTime(date, '00:00')) return [];
  const db = await database();
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const [services] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.provider_id AS providerId, s.duration_mins AS durationMins,
            p.timezone, s.is_active AS serviceActive, p.is_active AS providerActive
       FROM marketplace_services s
       JOIN marketplace_providers p ON p.id = s.provider_id
      WHERE s.id = ? AND s.is_active = 1 AND p.is_active = 1 LIMIT 1`,
    [serviceId],
  );
  const service = services[0];
  if (!service) return [];
  const timeZone = String(service.timezone || 'Africa/Johannesburg');
  const [hours] = await db.query<RowDataPacket[]>(
    `SELECT start_time AS startTime, end_time AS endTime
       FROM marketplace_provider_availability
      WHERE provider_id = ? AND weekday = ? AND is_open = 1 LIMIT 1`,
    [service.providerId, weekday],
  );
  if (!hours[0]?.startTime || !hours[0]?.endTime) return [];
  const start = timeStringToMinutes(clock(String(hours[0].startTime)));
  const end = timeStringToMinutes(clock(String(hours[0].endTime)));
  const duration = Number(service.durationMins);
  if (end <= start || duration <= 0) return [];

  const [bookings] = await db.query<RowDataPacket[]>(
    `SELECT id, DATE_FORMAT(appointment_at, '%Y-%m-%d %H:%i:%s') AS appointmentAt,
            duration_mins AS durationMins
       FROM marketplace_bookings
      WHERE provider_id = ? AND DATE(appointment_at) = ?
        AND status IN ('pending', 'confirmed')`,
    [service.providerId, date],
  );
  const occupied = bookings
    .filter((booking) => String(booking.id) !== excludeBookingId)
    .map((booking) => {
      const minute = timeStringToMinutes(String(booking.appointmentAt).slice(11, 16));
      return { start: minute, end: minute + Number(booking.durationMins) };
    });

  const localNow = zonedClock(timeZone);
  const slots: string[] = [];
  for (let minute = start; minute + duration <= end; minute += 30) {
    if (date < localNow.date || (date === localNow.date && minute <= localNow.minutes)) continue;
    const overlaps = occupied.some((booking) => minute < booking.end && minute + duration > booking.start);
    if (!overlaps) {
      slots.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`);
    }
  }
  return slots;
}

export function bookingDateTime(date: string, time: string): string | null {
  return safeLocalDateTime(date, time);
}
