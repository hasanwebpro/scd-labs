/** What the Start button does to the database: seed an empty one, never touch one with data. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env';
import { openDatabase, type DB } from '../src/db/client';
import { databaseUrl, dropDatabase, recreateDatabase } from '../src/db/databases';
import { prepareDatabase } from '../src/db/prepare';
import * as s from '../src/db/schema';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
const url = databaseUrl(config.DATABASE_URL, `temo_test_${process.pid}_prepare`);
let db: DB;
beforeAll(async () => { await recreateDatabase(url); db = openDatabase(url); });
afterAll(async () => { await db.close(); await dropDatabase(url); });

describe('preparing the database at start', () => {
  it('creates the tables and demo data once, and keeps later changes', async () => {
    expect(await prepareDatabase(db, config.rootDir, { quiet: true })).toBe('seeded');
    const before = await db.$count(s.products);
    expect(before).toBeGreaterThan(100);
    await db.update(s.users).set({ name: 'Changed by me' }).where(eq(s.users.email, 'shopper@temo.test'));
    expect(await prepareDatabase(db, config.rootDir, { quiet: true })).toBe('ready');
    expect(await db.$count(s.products)).toBe(before);
    expect((await db.select().from(s.users).where(eq(s.users.email, 'shopper@temo.test')))[0].name).toBe('Changed by me');
  });
});
