export type AccountRole = 'customer' | 'provider';

export interface AppUser {
  id: string;
  openId: string;
  email: string | null;
  fullName: string;
  roles: AccountRole[];
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
}

export interface Listing {
  serviceId: string;
  serviceSlug: string;
  serviceTitle: string;
  serviceDescription: string;
  servicePrice: number;
  durationMins: number;
  serviceImage: string | null;
  providerId: string;
  providerSlug: string;
  providerName: string;
  categorySlug: string;
  categoryName: string;
  location: string;
  city: string;
  providerImage: string | null;
}

export interface AvailabilityDay {
  weekday: number;
  isOpen: boolean;
  startTime: string;
  endTime: string;
}

export interface BookingRecord {
  id: string;
  providerId: string;
  providerSlug: string;
  serviceId: string;
  serviceSlug: string;
  customerId: string;
  serviceTitle: string;
  providerName: string;
  priceZar: number;
  durationMins: number;
  customerName: string;
  customerEmail: string | null;
  appointmentAt: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes: string;
}

export interface ProviderRevenueDay {
  date: string;
  label: string;
  value: number;
  bookings: number;
}

export interface ProviderTopService {
  serviceId: string;
  title: string;
  bookings: number;
  value: number;
}

export interface ProviderAnalytics {
  monthLabel: string;
  completedServiceValueThisMonth: number;
  completedBookingsThisMonth: number;
  appointmentsThisMonth: number;
  upcomingAppointmentsNext7Days: number;
  expectedServiceValueNext30Days: number;
  revenueByDay: ProviderRevenueDay[];
  topServices: ProviderTopService[];
}

export interface ProviderScheduleItem {
  id: string;
  serviceTitle: string;
  customerName: string;
  appointmentAt: string;
  durationMins: number;
  priceZar: number;
  status: 'pending' | 'confirmed';
}

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function formatRand(value: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'service';
}

export function safeLocalDateTime(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return `${date} ${time}:00`;
}

export function timeStringToMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}
