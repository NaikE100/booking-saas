import mysql from 'mysql2/promise';
import { defaultCategories, marketplaceMigrationV1 } from '../src/lib/migrations.ts';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is missing from this runtime; no migration was run.');
  process.exit(1);
}

const pool = mysql.createPool(connectionString);
let connection;
let lockHeld = false;
try {
  connection = await pool.getConnection();
  const [lockRows] = await connection.query(
    "SELECT GET_LOCK('booking_marketplace_schema', 20) AS acquired",
  );
  if (Number(lockRows[0]?.acquired) !== 1) {
    throw new Error('Timed out waiting for the marketplace schema lock.');
  }
  lockHeld = true;

  await connection.query(`CREATE TABLE IF NOT EXISTS marketplace_schema_migrations (
    version INT NOT NULL PRIMARY KEY,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  const [versions] = await connection.query(
    'SELECT version FROM marketplace_schema_migrations ORDER BY version DESC LIMIT 1',
  );
  const currentVersion = Number(versions[0]?.version ?? 0);

  if (currentVersion < 1) {
    for (const statement of marketplaceMigrationV1) {
      await connection.query(statement);
    }
    for (const category of defaultCategories) {
      await connection.execute(
        'INSERT IGNORE INTO marketplace_categories (slug, name, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)',
        [category.slug, category.name, category.description, category.icon, category.sortOrder],
      );
    }
    await connection.execute('INSERT INTO marketplace_schema_migrations (version) VALUES (1)');
    console.log('Marketplace schema migration 1 applied.');
  } else {
    console.log(`Marketplace schema is current at version ${currentVersion}.`);
  }
} catch (error) {
  console.error(`Marketplace migration failed: ${error instanceof Error ? error.message : 'Unknown database error'}`);
  process.exitCode = 1;
} finally {
  if (connection && lockHeld) {
    try {
      await connection.query("SELECT RELEASE_LOCK('booking_marketplace_schema')");
    } catch {
      // Connection shutdown below also releases any held server-side lock.
    }
  }
  connection?.release();
  await pool.end();
}
