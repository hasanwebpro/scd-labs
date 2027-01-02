/**
 * MySQL connection pool. Repositories use one `db` handle; inside a unit of work the same handle
 * automatically runs on that transaction's connection, so repository code never passes it around.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import path from 'node:path';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import * as schema from './schema';

export type Connection = MySql2Database<typeof schema>;
export type DB = Connection & { close(): Promise<void> };

/** The transaction the current request is running in, if any. */
export const activeTransaction = new AsyncLocalStorage<Connection>();

export function openDatabase(url: string): DB {
  const pool = mysql.createPool({ uri: url, connectionLimit: 10, timezone: 'Z', dateStrings: true, decimalNumbers: true });
  pool.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"));
  const root = drizzle(pool, { schema, mode: 'default' });
  return new Proxy(root, {
    get(target, property) {
      if (property === 'close') return () => pool.end();
      const current = activeTransaction.getStore() ?? target;
      const value = Reflect.get(current, property, current);
      return typeof value === 'function' ? value.bind(current) : value;
    },
  }) as unknown as DB;
}

export async function runMigrations(db: DB): Promise<void> {
  await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, 'migrations') });
}
