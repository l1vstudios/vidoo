import { SQL } from 'bun';

export function databaseUrl() {
  const value =
    process.env.VIDOO_DATABASE_URL || 'mysql://root@127.0.0.1:3306/vidoo';
  const url = new URL(value);
  if (url.protocol !== 'mysql:' || url.pathname !== '/vidoo') {
    throw new Error(
      'VIDOO_DATABASE_URL harus mengarah tepat ke database MySQL vidoo.',
    );
  }
  return url;
}

export const db = new SQL(databaseUrl().toString());

export async function migrate() {
  try {
    await db`SELECT 1`;
  } catch {
    const root = databaseUrl();
    root.pathname = '/mysql';
    const admin = new SQL(root.toString());
    try {
      await admin.unsafe(
        'CREATE DATABASE IF NOT EXISTS `vidoo` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
      );
    } finally {
      await admin.close();
    }
  }
  const schema = await Bun.file(
    new URL('./schema.sql', import.meta.url),
  ).text();
  for (const statement of schema
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)) {
    await db.unsafe(statement);
  }
  const [retryColumn]=await db`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'vidoo' AND TABLE_NAME = 'recovery_progress' AND COLUMN_NAME = 'provider_retries'`;
  if(!retryColumn) await db.unsafe('ALTER TABLE recovery_progress ADD COLUMN provider_retries SMALLINT UNSIGNED NOT NULL DEFAULT 0');
  const [resumeColumn]=await db`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'vidoo' AND TABLE_NAME = 'recovery_progress' AND COLUMN_NAME = 'provider_resume_at'`;
  if(!resumeColumn) await db.unsafe('ALTER TABLE recovery_progress ADD COLUMN provider_resume_at BIGINT UNSIGNED NULL');
}
