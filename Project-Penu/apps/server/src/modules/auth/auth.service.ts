import type { UserDTO } from '@temo/shared';
import { addDays, type Clock } from '../../core/clock';
import { BusinessRuleError, ConflictError, ForbiddenError, UnauthorizedError, assertFound } from '../../core/errors';
import type { AuthUser } from '../../http/context';
import type { PasswordHasher } from '../../infrastructure/security/passwordHasher';
import type { TokenGenerator } from '../../infrastructure/security/tokens';
import type { SellerRepository } from '../sellers/seller.repository';
import { toSellerDTO } from '../sellers/seller.mapper';
import type { SessionRepository, UserRepository, UserRow } from './user.repository';

/** Observer hook so other modules (e.g. promotions) can react to sign-ups without coupling. */
export interface UserRegisteredListener { onUserRegistered(userId: number): Promise<void> }

export interface IssuedSession { token: string; expiresAt: Date; user: UserDTO }

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly sellers: SellerRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenGenerator,
    private readonly clock: Clock,
    private readonly sessionTtlDays: number,
    private readonly listeners: UserRegisteredListener[] = [],
  ) {}

  async register(input: { name: string; email: string; password: string }, userAgent: string | null): Promise<IssuedSession> {
    if (await this.users.findByEmail(input.email)) throw new ConflictError('An account with this email already exists');
    const user = await this.users.create({ name: input.name, email: input.email, passwordHash: this.hasher.hash(input.password) });
    for (const l of this.listeners) await l.onUserRegistered(user.id);
    return await this.issueSession(user, userAgent);
  }

  async login(input: { email: string; password: string }, userAgent: string | null): Promise<IssuedSession> {
    const user = await this.users.findByEmail(input.email);
    if (!user || !this.hasher.verify(input.password, user.passwordHash)) throw new UnauthorizedError('Incorrect email or password');
    if (user.status === 'BANNED') throw new ForbiddenError('This account has been suspended. Contact support.');
    return await this.issueSession(user, userAgent);
  }

  async logout(tokenHash: string | undefined): Promise<void> { if (tokenHash) await this.sessions.delete(tokenHash); }

  async resolveSession(token: string): Promise<{ user: AuthUser; tokenHash: string } | null> {
    const tokenHash = this.tokens.hash(token);
    const session = await this.sessions.findValid(tokenHash, this.clock.now().toISOString());
    if (!session) return null;
    const user = await this.users.findById(session.userId);
    if (!user || user.status === 'BANNED') return null;
    const seller = await this.sellers.findByUserId(user.id);
    return {
      tokenHash,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, sellerId: seller?.id ?? null, sellerActive: seller?.status === 'ACTIVE' },
    };
  }

  async me(userId: number): Promise<UserDTO> { return await this.toDTO(assertFound(await this.users.findById(userId), 'User')); }

  async changePassword(userId: number, currentTokenHash: string | undefined, input: { currentPassword: string; newPassword: string }): Promise<void> {
    const user = assertFound(await this.users.findById(userId), 'User');
    if (!this.hasher.verify(input.currentPassword, user.passwordHash)) throw new BusinessRuleError('Current password is incorrect', 'WRONG_PASSWORD');
    if (input.currentPassword === input.newPassword) throw new BusinessRuleError('New password must be different');
    await this.users.update(userId, { passwordHash: this.hasher.hash(input.newPassword) });
    await this.sessions.deleteForUser(userId, currentTokenHash); // sign out other devices
  }

  async toDTO(user: UserRow): Promise<UserDTO> {
    const seller = await this.sellers.findByUserId(user.id);
    return {
      id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, status: user.status,
      creditBalance: user.creditBalance, createdAt: user.createdAt, seller: seller ? toSellerDTO(seller) : null,
    };
  }

  private async issueSession(user: UserRow, userAgent: string | null): Promise<IssuedSession> {
    const token = this.tokens.generate();
    const expiresAt = addDays(this.clock.now(), this.sessionTtlDays);
    await this.sessions.create({ userId: user.id, tokenHash: this.tokens.hash(token), userAgent: userAgent?.slice(0, 200) ?? null, expiresAt: expiresAt.toISOString() });
    return { token, expiresAt, user: await this.toDTO(user) };
  }
}
