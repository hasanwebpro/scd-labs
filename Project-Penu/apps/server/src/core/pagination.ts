import type { Paginated } from '@temo/shared';

export interface PageRequest { page: number; pageSize: number }
export const offsetOf = ({ page, pageSize }: PageRequest) => (page - 1) * pageSize;
export const paginate = <T>(items: T[], total: number, { page, pageSize }: PageRequest): Paginated<T> => ({
  items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)),
});
export const parsePage = (q: Record<string, unknown>, defaultSize = 20, maxSize = 100): PageRequest => {
  const page = Math.max(1, Number.parseInt(String(q.page ?? '1'), 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Number.parseInt(String(q.pageSize ?? defaultSize), 10) || defaultSize));
  return { page, pageSize };
};
