import { activeTransaction, type Connection, type DB } from './client';

/** Unit of Work: runs a function inside one MySQL transaction. Everything succeeds or nothing does. */
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

const DEADLOCK_CODES = new Set([1213, 1205]); // deadlock found, lock wait timeout
export const mysqlErrorCode = (err: unknown): number | undefined =>
  (err as { errno?: number })?.errno ?? (err as { cause?: { errno?: number } })?.cause?.errno;

export class MySqlUnitOfWork implements UnitOfWork {
  constructor(private readonly db: DB) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    const start = (connection: Connection) =>
      connection.transaction((tx) => activeTransaction.run(tx as unknown as Connection, work), { isolationLevel: 'read committed' });
    const outer = activeTransaction.getStore();
    if (outer) return start(outer); // nested work becomes a savepoint
    for (let attempt = 1; ; attempt++) {
      try {
        return await start(this.db);
      } catch (err) {
        // MySQL rolls one side of a deadlock back; running it again is the documented remedy.
        if (attempt >= 3 || !DEADLOCK_CODES.has(mysqlErrorCode(err) ?? 0)) throw err;
      }
    }
  }
}
