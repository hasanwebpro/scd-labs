/** Small helpers for the few things MySQL and Drizzle do not do in one call. */
import { eq, type SQL } from 'drizzle-orm';
import type { MySqlColumn, MySqlTable } from 'drizzle-orm/mysql-core';
import type { DB } from './client';

/** Runs a hand-written query and returns its rows. */
export async function queryRows<T>(db: DB, query: SQL): Promise<T[]> {
  const [result] = await db.execute(query);
  return result as unknown as T[];
}

/** MySQL has no RETURNING clause, so insert first and then read the new row by its id. */
export async function insertReturning<T extends MySqlTable & { id: MySqlColumn }>(db: DB, table: T, values: T['$inferInsert']): Promise<T['$inferSelect']> {
  const [result] = await db.insert(table).values(values as never);
  const found = await db.select().from(table as MySqlTable).where(eq(table.id, result.insertId));
  return found[0] as T['$inferSelect'];
}

/** Runs async work one item at a time, keeping order (a transaction has only one connection). */
export async function inSequence<T, U>(items: readonly T[], work: (item: T, index: number) => Promise<U>): Promise<U[]> {
  const out: U[] = [];
  for (const [index, item] of items.entries()) out.push(await work(item, index));
  return out;
}
