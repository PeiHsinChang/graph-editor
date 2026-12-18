import { readFile } from 'node:fs/promises';
import pg from 'pg';

if (!process.env.DATABASE_URL?.trim()) {
  console.error('DATABASE_URL is required. Set it in .env or in the environment.');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3000,
});

try {
  const sql = await readFile(new URL('./migrations/001_workflows.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('Workflow migration applied.');
} catch (error) {
  console.error('Workflow migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
