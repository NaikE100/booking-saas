import 'server-only';

import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { ProviderAnalytics } from '@/lib/domain';

const DEFAULT_TIMEZONE = 'Africa/Johannesburg';

export interface ProviderAnalyticsWindow {
  timezone: string;
  today: string;
  now: string;
  monthStart: string;
  nextMonthStart: string;
  chartStart: string;
  tomorrow: string;
  sevenDaysEnd: string;
  thirtyDaysEnd: string;
  monthLabel: string;
}

function normalizeTimeZone(timezone: string): string {
  try {
    new Intl.DateTimeFormat('en-ZA', { timeZone: timezone }).format(new Date());
    return timezone;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function shiftDate(date: string, days: number): string {
  const result = new Date(`${date}T12:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function nextMonth(date: string): string {
  const result = new Date(`${date}T12:00:00.000Z`);
  result.setUTCMonth(result.getUTCMonth() + 1, 1);
  return result.toISOString().slice(0, 10);
}

function partsInZone(timezone: string, now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = `${values.year}-${values.month}-${values.day}`;
  return { date, time: `${values.hour}:${values.minute}` };
}

export function providerAnalyticsWindow(timezone: string, now = new Date()): ProviderAnalyticsWindow {
  const resolvedTimezone = normalizeTimeZone(timezone || DEFAULT_TIMEZONE);
  const local = partsInZone(resolvedTimezone, now);
  const monthStart = `${local.date.slice(0, 7)}-01`;
  const monthDate = new Date(`${monthStart}T12:00:00.000Z`);
  const monthLabel = new Intl.DateTimeFormat('en-ZA', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(monthDate);

  return {
    timezone: resolvedTimezone,
    today: local.date,
    now: `${local.date} ${local.time}:00`,
    monthStart,
    nextMonthStart: nextMonth(monthStart),
    chartStart: shiftDate(local.date, -6),
    tomorrow: shiftDate(local.date, 1),
    sevenDaysEnd: shiftDate(local.date, 7),
    thirtyDaysEnd: shiftDate(local.date, 30),
    monthLabel,
  };
}

function weekdayLabel(date: string): string {
  return new Intl.DateTimeFormat('en-ZA', {
    timeZone: 'UTC',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function emptyProviderAnalytics(timezone: string): ProviderAnalytics {
  const window = providerAnalyticsWindow(timezone);
  const revenueByDay = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(window.chartStart, index);
    return { date, label: weekdayLabel(date), value: 0, bookings: 0 };
  });
  return {
    monthLabel: window.monthLabel,
    completedServiceValueThisMonth: 0,
    completedBookingsThisMonth: 0,
    appointmentsThisMonth: 0,
    upcomingAppointmentsNext7Days: 0,
    expectedServiceValueNext30Days: 0,
    revenueByDay,
    topServices: [],
  };
}

export async function loadProviderAnalytics(
  db: Pool,
  providerId: string,
  timezone: string,
): Promise<ProviderAnalytics> {
  const window = providerAnalyticsWindow(timezone);
  const [[summaryRows], [revenueRows], [serviceRows]] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'completed' AND appointment_at >= ? AND appointment_at < ? THEN price_zar ELSE 0 END), 0) AS completedServiceValue,
         COALESCE(SUM(CASE WHEN status = 'completed' AND appointment_at >= ? AND appointment_at < ? THEN 1 ELSE 0 END), 0) AS completedBookings,
         COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed', 'completed') AND appointment_at >= ? AND appointment_at < ? THEN 1 ELSE 0 END), 0) AS appointmentsThisMonth,
         COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed') AND appointment_at >= ? AND appointment_at < ? THEN 1 ELSE 0 END), 0) AS upcomingAppointmentsNext7Days,
         COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed') AND appointment_at >= ? AND appointment_at < ? THEN price_zar ELSE 0 END), 0) AS expectedServiceValueNext30Days
       FROM marketplace_bookings
       WHERE provider_id = ?
       LIMIT 1`,
      [
        `${window.monthStart} 00:00:00`, `${window.nextMonthStart} 00:00:00`,
        `${window.monthStart} 00:00:00`, `${window.nextMonthStart} 00:00:00`,
        `${window.monthStart} 00:00:00`, `${window.nextMonthStart} 00:00:00`,
        `${window.now}`, `${window.sevenDaysEnd} 00:00:00`,
        `${window.now}`, `${window.thirtyDaysEnd} 00:00:00`,
        providerId,
      ],
    ),
    db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(appointment_at, '%Y-%m-%d') AS date,
              COUNT(*) AS bookings, COALESCE(SUM(price_zar), 0) AS value
         FROM marketplace_bookings
        WHERE provider_id = ? AND status = 'completed'
          AND appointment_at >= ? AND appointment_at < ?
        GROUP BY DATE_FORMAT(appointment_at, '%Y-%m-%d')
        ORDER BY date ASC LIMIT 7`,
      [providerId, `${window.chartStart} 00:00:00`, `${window.tomorrow} 00:00:00`],
    ),
    db.query<RowDataPacket[]>(
      `SELECT service_id AS serviceId, service_title AS title,
              COUNT(*) AS bookings, COALESCE(SUM(price_zar), 0) AS value
         FROM marketplace_bookings
        WHERE provider_id = ? AND status IN ('pending', 'confirmed', 'completed')
          AND appointment_at >= ? AND appointment_at < ?
        GROUP BY service_id, service_title
        ORDER BY bookings DESC, value DESC LIMIT 3`,
      [providerId, `${window.monthStart} 00:00:00`, `${window.nextMonthStart} 00:00:00`],
    ),
  ]);

  const summary = summaryRows[0] ?? {};
  const dailyValues = new Map<string, { value: number; bookings: number }>();
  for (const row of revenueRows) {
    dailyValues.set(String(row.date), {
      value: Number(row.value) || 0,
      bookings: Number(row.bookings) || 0,
    });
  }
  const revenueByDay = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(window.chartStart, index);
    const day = dailyValues.get(date);
    return { date, label: weekdayLabel(date), value: day?.value ?? 0, bookings: day?.bookings ?? 0 };
  });

  return {
    monthLabel: window.monthLabel,
    completedServiceValueThisMonth: Number(summary.completedServiceValue) || 0,
    completedBookingsThisMonth: Number(summary.completedBookings) || 0,
    appointmentsThisMonth: Number(summary.appointmentsThisMonth) || 0,
    upcomingAppointmentsNext7Days: Number(summary.upcomingAppointmentsNext7Days) || 0,
    expectedServiceValueNext30Days: Number(summary.expectedServiceValueNext30Days) || 0,
    revenueByDay,
    topServices: serviceRows.map((row) => ({
      serviceId: String(row.serviceId),
      title: String(row.title),
      bookings: Number(row.bookings) || 0,
      value: Number(row.value) || 0,
    })),
  };
}
