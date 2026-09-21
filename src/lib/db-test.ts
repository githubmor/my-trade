import { db } from './db';

export async function testDatabaseConnection() {
  const result = await db.query<{
    now: string;
    database: string;
  }>(`
    SELECT
      NOW() AS now,
      current_database() AS database
  `);

  return result.rows[0];
}
