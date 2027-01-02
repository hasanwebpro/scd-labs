import type { Clock } from '../../core/clock';
import { BusinessRuleError } from '../../core/errors';
import type { UnitOfWork } from '../../db/transaction';
import type { Mailer } from '../../infrastructure/mail/mailer';
import type { PasswordHasher } from '../../infrastructure/security/passwordHasher';
import type { TokenGenerator } from '../../infrastructure/security/tokens';
import type { PasswordResetRepository } from './passwordReset.repository';
import type { SessionRepository, UserRepository } from './user.repository';

const LINK_MINUTES = 30;

/** Forgotten passwords: an emailed one-time link that works for 30 minutes. */
export class PasswordResetService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly resets: PasswordResetRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenGenerator,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
    private readonly siteUrl: string,
  ) {}

  /** Says nothing about whether the account exists, so the form cannot be used to look people up. */
  async request(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || user.status === 'BANNED') return;
    const token = this.tokens.generate();
    await this.uow.run(() => this.resets.replace(user.id, this.tokens.hash(token), new Date(this.clock.now().getTime() + LINK_MINUTES * 60_000).toISOString()));
    await this.mailer.send({
      to: user.email, subject: 'Reset your Penu password',
      text: `Hello ${user.name},\n\nOpen this link to choose a new password. It works once, for ${LINK_MINUTES} minutes:\n\n${this.siteUrl}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`,
    });
  }

  async reset(token: string, newPassword: string): Promise<void> {
    await this.uow.run(async () => {
      const userId = await this.resets.consume(this.tokens.hash(token), this.clock.now().toISOString());
      if (!userId) throw new BusinessRuleError('This link has expired or was already used. Ask for a new one.', 'RESET_LINK_INVALID');
      await this.users.update(userId, { passwordHash: this.hasher.hash(newPassword) });
      await this.sessions.deleteForUser(userId);
    });
  }
}
