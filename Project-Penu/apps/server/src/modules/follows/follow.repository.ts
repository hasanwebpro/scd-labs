import { and, eq, sql } from 'drizzle-orm';
import type { DB } from '../../db/client';
import { sellers, storeFollows } from '../../db/schema';

export interface FollowRepository {
  isFollowing(userId: number, sellerId: number): Promise<boolean>;
  follow(userId: number, sellerId: number): Promise<void>;
  unfollow(userId: number, sellerId: number): Promise<void>;
}

export class DrizzleFollowRepository implements FollowRepository {
  constructor(private readonly db: DB) {}
  async isFollowing(userId: number, sellerId: number) {
    return !!(await this.db.select().from(storeFollows).where(and(eq(storeFollows.userId, userId), eq(storeFollows.sellerId, sellerId))))[0];
  }
  async follow(userId: number, sellerId: number) {
    const [added] = await this.db.insert(storeFollows).ignore().values({ userId, sellerId });
    if (added.affectedRows) await this.count(sellerId, 1);
  }
  async unfollow(userId: number, sellerId: number) {
    const [removed] = await this.db.delete(storeFollows).where(and(eq(storeFollows.userId, userId), eq(storeFollows.sellerId, sellerId)));
    if (removed.affectedRows) await this.count(sellerId, -1);
  }
  private async count(sellerId: number, delta: number) {
    await this.db.update(sellers).set({ followers: sql`GREATEST(0, ${sellers.followers} + ${delta})` }).where(eq(sellers.id, sellerId));
  }
}
