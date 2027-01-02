import { NotFoundError } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { SellerRepository } from '../sellers/seller.repository';
import type { FollowRepository } from './follow.repository';

/** Shoppers follow stores to hear about new items. */
export class FollowService {
  constructor(private readonly follows: FollowRepository, private readonly sellers: SellerRepository, private readonly uow: UnitOfWork) {}
  async follow(userId: number, sellerId: number): Promise<void> {
    if ((await this.sellers.findById(sellerId))?.status !== 'ACTIVE') throw new NotFoundError('Store');
    await this.uow.run(() => this.follows.follow(userId, sellerId));
  }
  async unfollow(userId: number, sellerId: number): Promise<void> { await this.uow.run(() => this.follows.unfollow(userId, sellerId)); }
  async isFollowing(userId: number | null, sellerId: number): Promise<boolean> { return userId !== null && await this.follows.isFollowing(userId, sellerId); }
}
