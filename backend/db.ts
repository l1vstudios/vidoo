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
}
