import type { Paginated, TicketCategory, TicketDTO, TicketStatus } from '@temo/shared';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../core/errors';
import { paginate, type PageRequest } from '../../core/pagination';
import type { UnitOfWork } from '../../db/transaction';
import type { OrderRepository } from '../orders/order.repository';
import type { Notifier } from '../notifications/notification.service';
import type { TicketRepository, TicketRow } from './ticket.repository';

const toTicketDTO = (t: TicketRow): TicketDTO => ({
  id: t.id, userId: t.userId, customerName: t.customerName, subject: t.subject, category: t.category, status: t.status,
  orderId: t.orderId, orderNumber: t.orderNumber, createdAt: t.createdAt, updatedAt: t.updatedAt, lastMessage: t.lastMessage ?? undefined,
});

/** Customer-service tickets: shoppers open threads, staff reply; statuses track who owes the next reply. */
export class SupportService {
  constructor(private readonly tickets: TicketRepository, private readonly orders: OrderRepository, private readonly uow: UnitOfWork, private readonly notifier: Notifier) {}

  async open(userId: number, input: { subject: string; category: TicketCategory; orderId?: number | null; message: string }): Promise<TicketDTO> {
    const id = await this.uow.run(async () => {
      if (input.orderId) {
        const o = await this.orders.findById(input.orderId);
        if (!o || o.userId !== userId) throw new NotFoundError('Order');
      }
      const ticketId = await this.tickets.create({ userId, orderId: input.orderId ?? null, subject: input.subject, category: input.category });
      await this.tickets.addMessage(ticketId, userId, false, input.message);
      return ticketId;
    });
    return await this.detail(id, { id: userId, isStaff: false });
  }

  async list(filter: { userId?: number; status?: TicketStatus }, page: PageRequest): Promise<Paginated<TicketDTO>> {
    const { items, total } = await this.tickets.list(filter, page);
    return paginate(items.map(toTicketDTO), total, page);
  }

  async detail(id: number, viewer: { id: number; isStaff: boolean }): Promise<TicketDTO> {
    const t = await this.tickets.find(id);
    if (!t) throw new NotFoundError('Ticket');
    if (!viewer.isStaff && t.userId !== viewer.id) throw new ForbiddenError();
    return {
      ...toTicketDTO(t),
      messages: (await this.tickets.messages(id)).map((m) => ({ id: m.id, authorName: m.isStaff ? `${m.authorName} (Penu Support)` : m.authorName, isStaff: m.isStaff, body: m.body, createdAt: m.createdAt })),
    };
  }

  async reply(id: number, viewer: { id: number; isStaff: boolean }, body: string): Promise<TicketDTO> {
    await this.uow.run(async () => {
      const t = await this.tickets.find(id);
      if (!t) throw new NotFoundError('Ticket');
      if (!viewer.isStaff && t.userId !== viewer.id) throw new ForbiddenError();
      if (t.status === 'CLOSED') throw new BusinessRuleError('This conversation is closed. Please open a new request.');
      await this.tickets.addMessage(id, viewer.id, viewer.isStaff, body);
      await this.tickets.setStatus(id, viewer.isStaff ? 'AWAITING_CUSTOMER' : 'OPEN');
      if (viewer.isStaff) await this.notifier.notify(t.userId, { type: 'SUPPORT', title: 'Support replied to you', body: t.subject, link: `/support/tickets/${id}` });
    });
    return await this.detail(id, viewer);
  }

  async setStatus(id: number, viewer: { id: number; isStaff: boolean }, status: TicketStatus): Promise<TicketDTO> {
    const t = await this.tickets.find(id);
    if (!t) throw new NotFoundError('Ticket');
    if (!viewer.isStaff && (t.userId !== viewer.id || !['RESOLVED', 'CLOSED'].includes(status))) throw new ForbiddenError();
    await this.tickets.setStatus(id, status);
    return await this.detail(id, viewer);
  }
}
