/* eslint-disable no-console */
import { pathToFileURL } from 'node:url';
import { loadConfig } from '../config/env';
import { openDatabase, runMigrations, type DB } from './client';
import * as s from './schema';
import { seed } from './seed';

/** Brings the tables up to date and, in an empty database only, adds the demo data. Safe to run at every start. */
export async function prepareDatabase(db: DB, rootDir: string, opts: { quiet?: boolean } = {}): Promise<'seeded' | 'ready'> {
  await runMigrations(db);
  if ((await db.select({ id: s.users.id }).from(s.users).limit(1)).length) return 'ready';
  await seed(db, rootDir, opts);
  return 'seeded';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const db = openDatabase(config.DATABASE_URL);
  try { console.log(await prepareDatabase(db, config.rootDir) === 'seeded' ? 'Tables created and demo data loaded' : 'Tables are up to date'); } finally { await db.close(); }
}
