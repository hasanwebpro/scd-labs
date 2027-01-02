import { loadConfig } from './config/env';
import { createContainer } from './container';
import { createLogger } from './core/logger';
import { openDatabase, runMigrations } from './db/client';
import { createApp } from './http/app';
import { startJobs } from './jobs';

const config = loadConfig();
const logger = createLogger(config);
const db = openDatabase(config.DATABASE_URL);
await runMigrations(db);
const container = createContainer(db, config, logger);
const app = createApp(container);
const stopJobs = startJobs(container);

const ready = () => logger.info(`Penu API listening on http://localhost:${config.PORT}`);
const server = config.HOST ? app.listen(config.PORT, config.HOST, ready) : app.listen(config.PORT, ready);

const shutdown = (signal: string) => {
  logger.info(`${signal} received, shutting down`);
  stopJobs();
  server.close(() => { void db.close().finally(() => process.exit(0)); });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
