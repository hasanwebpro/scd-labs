import { count, desc, eq } from 'drizzle-orm';
import type { AuditLogDTO } from '@temo/shared';
import type { DB } from '../../db/client';
import { auditLogs, users } from '../../db/schema';
import { offsetOf, type PageRequest } from '../../core/pagination';

/** Append-only log of privileged actions (accountability for admins and moderators). */
export interface AuditLog {
  record(actorId: number, action: string, entity: string, entityId: number | null, details?: unknown): Promise<void>;
  list(page: PageRequest): Promise<{ items: AuditLogDTO[]; total: number }>;
}

export class DrizzleAuditLog implements AuditLog {
  constructor(private readonly db: DB) {}
  async record(actorId: number, action: string, entity: string, entityId: number | null, details?: unknown) {
    await this.db.insert(auditLogs).values({ actorId, action, entity, entityId, details: details === undefined ? null : JSON.stringify(details) });
  }
  async list(page: PageRequest) {
    const items = (await this.db.select({ a: auditLogs, actorName: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId))
      .orderBy(desc(auditLogs.id)).limit(page.pageSize).offset(offsetOf(page)))
      .map((r) => ({ id: r.a.id, actorName: r.actorName ?? 'System', action: r.a.action, entity: r.a.entity, entityId: r.a.entityId, details: r.a.details, createdAt: r.a.createdAt }));
    return { items, total: (await this.db.select({ c: count() }).from(auditLogs))[0]?.c ?? 0 };
  }
}
