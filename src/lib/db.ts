import { Pool } from 'pg';

export const db = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? 'investment',
  user: process.env.DB_USER ?? 'investment',
  password: process.env.DB_PASSWORD ?? 'investment'
});
