import bcrypt from 'bcryptjs';

export interface PasswordHasher {
  hash(plain: string): string;
  verify(plain: string, hash: string): boolean;
}

/** bcrypt with a configurable cost factor (lower in tests for speed). */
export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly rounds = 10) {}
  hash(plain: string): string { return bcrypt.hashSync(plain, this.rounds); }
  verify(plain: string, hash: string): boolean { return bcrypt.compareSync(plain, hash); }
}
