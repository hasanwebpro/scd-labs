import { and, eq, gt } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { passwordResets } from '../../db/schema';

export interface PasswordResetRepository {
  /** Saves a new link and cancels the user's earlier ones. */
  replace(userId: number, tokenHash: string, expiresAt: string): Promise<void>;
  /** Uses up a valid link and returns its user, or null. Safe against two simultaneous uses. */
  consume(tokenHash: string, nowIso: string): Promise<number | null>;
}

export class DrizzlePasswordResetRepository implements PasswordResetRepository {
  constructor(private readonly db: DB) {}
  async replace(userId: number, tokenHash: string, expiresAt: string) {
    await this.db.delete(passwordResets).where(eq(passwordResets.userId, userId));
    await this.db.insert(passwordResets).values({ userId, tokenHash, expiresAt });
  }
  async consume(tokenHash: string, nowIso: string) {
    const valid = and(eq(passwordResets.tokenHash, tokenHash), gt(passwordResets.expiresAt, nowIso));
    const row = (await this.db.select().from(passwordResets).where(valid))[0];
    if (!row) return null;
    const [deleted] = await this.db.delete(passwordResets).where(eq(passwordResets.id, row.id));
    return deleted.affectedRows === 1 ? row.userId : null; // someone else used it first
  }
}
