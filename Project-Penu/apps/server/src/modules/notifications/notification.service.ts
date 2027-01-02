import { formatMoney, type NotificationDTO, type Paginated } from '@temo/shared';
import type { Clock } from '../../core/clock';
import { paginate, type PageRequest } from '../../core/pagination';
import type { SellerRepository } from '../sellers/seller.repository';
import type { Message, NotificationRepository } from './notification.repository';

/** What other modules need in order to tell someone something. */
export interface Notifier {
  notify(userId: number, message: Message): Promise<void>;
  notifySeller(sellerId: number, message: Message): Promise<void>;
  priceDropped(product: { id: number; title: string; slug: string }, price: number): Promise<void>;
  newListing(product: { title: string; slug: string; sellerId: number }): Promise<void>;
}

const short = (title: string) => (title.length > 90 ? `${title.slice(0, 89)}…` : title);

/** In-app notifications. They join the caller's transaction, so a cancelled change announces nothing. */
export class NotificationService implements Notifier {
  constructor(private readonly repo: NotificationRepository, private readonly sellers: SellerRepository, private readonly clock: Clock) {}

  async notify(userId: number, message: Message) { await this.repo.add(userId, message); }
  async notifySeller(sellerId: number, message: Message) {
    const seller = await this.sellers.findById(sellerId);
    if (seller) await this.repo.add(seller.userId, message);
  }
  async priceDropped(product: { id: number; title: string; slug: string }, price: number) {
    await this.repo.addForWishlist(product.id, { type: 'PRICE_DROP', title: 'Price drop on your wishlist', body: `${short(product.title)} is now ${formatMoney(price)}.`, link: `/product/${product.slug}` });
  }
  async newListing(product: { title: string; slug: string; sellerId: number }) {
    const seller = await this.sellers.findById(product.sellerId);
    if (seller) await this.repo.addForFollowers(seller.id, { type: 'NEW_ITEM', title: `New from ${seller.storeName}`, body: short(product.title), link: `/product/${product.slug}` });
  }

  async list(userId: number, page: PageRequest): Promise<Paginated<NotificationDTO>> {
    const { items, total } = await this.repo.list(userId, page);
    return paginate(items.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, link: n.link, read: n.readAt !== null, createdAt: n.createdAt })), total, page);
  }
  async unread(userId: number) { return await this.repo.unread(userId); }
  async markRead(userId: number, ids?: number[]) { await this.repo.markRead(userId, this.clock.now().toISOString(), ids); }
}
