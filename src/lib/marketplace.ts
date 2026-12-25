import 'server-only';

import type { RowDataPacket } from 'mysql2/promise';
import { database } from '@/lib/db';
import type { Category, Listing } from '@/lib/domain';

interface ListingRow extends RowDataPacket {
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

const listingSelect = `SELECT s.id AS serviceId, s.slug AS serviceSlug,
       s.title AS serviceTitle, s.description AS serviceDescription,
       s.price_zar AS servicePrice, s.duration_mins AS durationMins,
       s.image_url AS serviceImage, p.id AS providerId, p.slug AS providerSlug,
       p.business_name AS providerName, c.slug AS categorySlug,
       c.name AS categoryName, p.location, p.city, p.image_url AS providerImage
  FROM marketplace_services s
  JOIN marketplace_providers p ON p.id = s.provider_id
  JOIN marketplace_categories c ON c.slug = s.category_slug
 WHERE s.is_active = 1 AND p.is_active = 1`;

function toListing(row: ListingRow): Listing {
  return {
    serviceId: String(row.serviceId),
    serviceSlug: String(row.serviceSlug),
    serviceTitle: String(row.serviceTitle),
    serviceDescription: String(row.serviceDescription ?? ''),
    servicePrice: Number(row.servicePrice),
    durationMins: Number(row.durationMins),
    serviceImage: row.serviceImage ? String(row.serviceImage) : null,
    providerId: String(row.providerId),
    providerSlug: String(row.providerSlug),
    providerName: String(row.providerName),
    categorySlug: String(row.categorySlug),
    categoryName: String(row.categoryName),
    location: String(row.location ?? ''),
    city: String(row.city ?? ''),
    providerImage: row.providerImage ? String(row.providerImage) : null,
  };
}

export async function getCategories(): Promise<Category[]> {
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT slug, name, description, icon, sort_order AS sortOrder FROM marketplace_categories ORDER BY sort_order, name',
  );
  return rows.map((row) => ({
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description),
    icon: String(row.icon),
    sortOrder: Number(row.sortOrder),
  }));
}

export async function getListings(filters: {
  category?: string;
  query?: string;
  location?: string;
  maxPrice?: number;
  date?: string;
  limit?: number;
} = {}): Promise<Listing[]> {
  const db = await database();
  const where: string[] = [];
  const values: Array<string | number> = [];
  if (filters.category) {
    where.push('s.category_slug = ?');
    values.push(filters.category);
  }
  if (filters.query?.trim()) {
    const term = `%${filters.query.trim().slice(0, 80)}%`;
    where.push('(s.title LIKE ? OR s.description LIKE ? OR p.business_name LIKE ?)');
    values.push(term, term, term);
  }
  if (filters.location?.trim()) {
    const term = `%${filters.location.trim().slice(0, 80)}%`;
    where.push('(p.location LIKE ? OR p.city LIKE ?)');
    values.push(term, term);
  }
  if (Number.isFinite(filters.maxPrice) && Number(filters.maxPrice) > 0) {
    where.push('s.price_zar <= ?');
    values.push(Number(filters.maxPrice));
  }
  if (filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
    const weekday = new Date(`${filters.date}T12:00:00Z`).getUTCDay();
    where.push(`EXISTS (
      SELECT 1 FROM marketplace_provider_availability a
       WHERE a.provider_id = p.id AND a.weekday = ? AND a.is_open = 1
    )`);
    values.push(weekday);
  }
  const clause = where.length ? ` AND ${where.join(' AND ')}` : '';
  const limit = Math.min(Math.max(Math.trunc(filters.limit ?? 24), 1), 60);
  const [rows] = await db.query<ListingRow[]>(
    `${listingSelect}${clause} ORDER BY p.created_at DESC, s.created_at DESC LIMIT ?`,
    [...values, limit],
  );
  return rows.map(toListing);
}

export async function getProviderProfile(slug: string) {
  const db = await database();
  const [providers] = await db.query<RowDataPacket[]>(
    `SELECT p.id, p.slug, p.business_name AS businessName, p.description,
            p.location, p.city, p.timezone, p.contact_phone AS contactPhone,
            p.image_url AS imageUrl, c.slug AS categorySlug, c.name AS categoryName
       FROM marketplace_providers p
       JOIN marketplace_categories c ON c.slug = p.category_slug
      WHERE p.slug = ? AND p.is_active = 1
      LIMIT 1`,
    [slug],
  );
  const provider = providers[0];
  if (!provider) return null;
  const [services] = await db.query<RowDataPacket[]>(
    `SELECT id, slug, title, description, price_zar AS priceZar,
            duration_mins AS durationMins, image_url AS imageUrl
       FROM marketplace_services
      WHERE provider_id = ? AND is_active = 1
      ORDER BY created_at DESC`,
    [provider.id],
  );
  const [media] = await db.query<RowDataPacket[]>(
    `SELECT id, storage_key AS storageKey, media_kind AS mediaKind, alt_text AS altText
       FROM marketplace_provider_media
      WHERE provider_id = ? AND media_kind IN ('logo', 'portfolio')
      ORDER BY created_at DESC LIMIT 12`,
    [provider.id],
  );
  return {
    id: String(provider.id),
    slug: String(provider.slug),
    businessName: String(provider.businessName),
    description: String(provider.description ?? ''),
    location: String(provider.location ?? ''),
    city: String(provider.city ?? ''),
    timezone: String(provider.timezone ?? 'Africa/Johannesburg'),
    contactPhone: String(provider.contactPhone ?? ''),
    imageUrl: provider.imageUrl ? String(provider.imageUrl) : null,
    categorySlug: String(provider.categorySlug),
    categoryName: String(provider.categoryName),
    services: services.map((service) => ({
      id: String(service.id),
      slug: String(service.slug),
      title: String(service.title),
      description: String(service.description ?? ''),
      priceZar: Number(service.priceZar),
      durationMins: Number(service.durationMins),
      imageUrl: service.imageUrl ? String(service.imageUrl) : null,
    })),
    media: media.map((item) => ({
      id: String(item.id),
      storageKey: String(item.storageKey),
      mediaKind: String(item.mediaKind),
      altText: String(item.altText ?? ''),
    })),
  };
}

export async function getServiceBySlug(slug: string) {
  const db = await database();
  const [rows] = await db.query<ListingRow[]>(
    `${listingSelect} AND s.slug = ? LIMIT 1`,
    [slug],
  );
  return rows[0] ? toListing(rows[0]) : null;
}
