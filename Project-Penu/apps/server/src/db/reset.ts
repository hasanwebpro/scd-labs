/* Drops the database, re-applies the migrations and loads the demo data. */
import { loadConfig } from '../config/env';
import { openDatabase, runMigrations } from './client';
import { recreateDatabase } from './databases';
import { seed } from './seed/index';

const config = loadConfig();
await recreateDatabase(config.DATABASE_URL);
const db = openDatabase(config.DATABASE_URL);
await runMigrations(db);
await seed(db, config.rootDir);
await db.close();
console.log(`✔ Database reset and seeded (${new URL(config.DATABASE_URL).pathname.slice(1)})`);
