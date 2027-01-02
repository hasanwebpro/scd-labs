import type { z } from 'zod';
import { ValidationError } from '../core/errors';

/** Parses untrusted input with a zod schema, converting failures into a 400 with field errors. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    const first = Object.values(fields)[0] ?? 'Invalid request';
    throw new ValidationError(first, fields);
  }
  return result.data;
}

export const idOf = (raw: unknown): number => {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new ValidationError('Invalid id');
  return n;
};
