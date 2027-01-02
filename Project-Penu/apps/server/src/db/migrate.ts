import { loadConfig } from '../config/env';
import { openDatabase, runMigrations } from './client';

const config = loadConfig();
const db = openDatabase(config.DATABASE_URL);
await runMigrations(db);
await db.close();
console.log('✔ Migrations applied');
