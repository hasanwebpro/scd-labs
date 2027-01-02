import crypto from 'node:crypto';

/** Opaque session tokens: the raw value lives only in the httpOnly cookie, the DB stores its SHA-256. */
export interface TokenGenerator {
  generate(): string;
  hash(token: string): string;
}
export class RandomTokenGenerator implements TokenGenerator {
  generate(): string { return crypto.randomBytes(32).toString('base64url'); }
  hash(token: string): string { return crypto.createHash('sha256').update(token).digest('hex'); }
}
