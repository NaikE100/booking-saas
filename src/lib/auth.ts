import 'server-only';

import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import type { AppUser, AccountRole } from '@/lib/domain';
import { database } from '@/lib/db';
import type { RowDataPacket } from 'mysql2/promise';

export const SESSION_COOKIE = 'webdev_app_session';
export const OAUTH_STATE_COOKIE = 'booking_marketplace_oauth_state';
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function readPreviewIdentity(token: string): { openId: string } | null {
  const secret = process.env.MANUS_JWT_SECRET;
  const expectedAppId = process.env.MANUS_PROJECT_ID;
  const parts = token.split('.');
  if (!secret || !expectedAppId || parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      appId?: string;
      openId?: string;
      exp?: number;
    };
    if (header.alg !== 'HS256' || payload.appId !== expectedAppId || !payload.openId) {
      return null;
    }
    if (!Number.isInteger(payload.exp) || Number(payload.exp) <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    const expectedSignature = createHmac('sha256', secret)
      .update(`${parts[0]}.${parts[1]}`)
      .digest('base64url');
    if (!constantTimeEqual(parts[2], expectedSignature)) return null;
    return { openId: payload.openId };
  } catch {
    return null;
  }
}

async function findUserByOpenId(openId: string): Promise<AppUser | null> {
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.open_id AS openId, u.email, u.full_name AS fullName,
            GROUP_CONCAT(r.role ORDER BY r.role SEPARATOR ',') AS roles
       FROM marketplace_users u
       LEFT JOIN marketplace_user_roles r ON r.user_id = u.id
      WHERE u.open_id = ?
      GROUP BY u.id, u.open_id, u.email, u.full_name
      LIMIT 1`,
    [openId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    openId: String(row.openId),
    email: row.email ? String(row.email) : null,
    fullName: String(row.fullName ?? ''),
    roles: String(row.roles ?? '').split(',').filter(Boolean) as AccountRole[],
  };
}

export async function upsertOAuthUser(identity: {
  openId: string;
  email?: string | null;
  name?: string | null;
}, role: AccountRole): Promise<AppUser> {
  const db = await database();
  const id = randomUUID();
  await db.execute(
    `INSERT INTO marketplace_users (id, open_id, email, full_name)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       email = COALESCE(VALUES(email), email),
       full_name = CASE WHEN VALUES(full_name) <> '' THEN VALUES(full_name) ELSE full_name END`,
    [id, identity.openId, identity.email || null, identity.name?.trim().slice(0, 120) || ''],
  );
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT id FROM marketplace_users WHERE open_id = ? LIMIT 1',
    [identity.openId],
  );
  const userId = String(rows[0]?.id ?? '');
  if (!userId) throw new Error('The application account could not be created.');
  await db.execute(
    'INSERT IGNORE INTO marketplace_user_roles (user_id, role) VALUES (?, ?)',
    [userId, role],
  );
  const user = await findUserByOpenId(identity.openId);
  if (!user) throw new Error('The application account could not be loaded.');
  return user;
}

export async function createAppSession(userId: string): Promise<string> {
  const db = await database();
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
  await db.execute(
    'INSERT INTO marketplace_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [hashToken(token), userId, expires],
  );
  return token;
}

export async function deleteAppSession(token: string | undefined): Promise<void> {
  if (!token || token.split('.').length === 3) return;
  const db = await database();
  await db.execute('DELETE FROM marketplace_sessions WHERE token_hash = ?', [hashToken(token)]);
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const previewIdentity = readPreviewIdentity(token);
  if (previewIdentity) {
    const existing = await findUserByOpenId(previewIdentity.openId);
    if (existing) return existing;
    return upsertOAuthUser({ openId: previewIdentity.openId }, 'customer');
  }

  if (token.split('.').length === 3) return null;
  const db = await database();
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT u.id, u.open_id AS openId, u.email, u.full_name AS fullName,
            GROUP_CONCAT(r.role ORDER BY r.role SEPARATOR ',') AS roles
       FROM marketplace_sessions s
       JOIN marketplace_users u ON u.id = s.user_id
       LEFT JOIN marketplace_user_roles r ON r.user_id = u.id
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
      GROUP BY u.id, u.open_id, u.email, u.full_name
      LIMIT 1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    openId: String(row.openId),
    email: row.email ? String(row.email) : null,
    fullName: String(row.fullName ?? ''),
    roles: String(row.roles ?? '').split(',').filter(Boolean) as AccountRole[],
  };
}

export async function requireRole(role: AccountRole): Promise<AppUser | null> {
  const user = await getCurrentUser();
  if (!user || !user.roles.includes(role)) return null;
  return user;
}
