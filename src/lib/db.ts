import 'server-only';

import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';

const globalDb = globalThis as typeof globalThis & { marketplacePool?: Pool };

function createMarketplacePool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Managed marketplace database is not available in this runtime.');
  }

  // Preserve managed TLS/query options in the DSN while requesting string DATETIME
  // values so appointment wall-clock times remain independent of server timezone.
  const uri = new URL(connectionString);
  uri.searchParams.set('dateStrings', 'true');
  uri.searchParams.set('decimalNumbers', 'true');
  uri.searchParams.set('timezone', 'Z');
  uri.searchParams.set('waitForConnections', 'true');
  uri.searchParams.set('connectionLimit', '8');
  uri.searchParams.set('queueLimit', '0');

  return mysql.createPool(uri.toString());
}

function getPool(): Pool {
  globalDb.marketplacePool ??= createMarketplacePool();
  return globalDb.marketplacePool;
}

export async function database(): Promise<Pool> {
  return getPool();
}

export async function withTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const pool = await database();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
