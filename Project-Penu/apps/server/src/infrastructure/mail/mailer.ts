import fs from 'node:fs/promises';
import path from 'node:path';
import type { Logger } from '../../core/logger';

export interface Mail { to: string; subject: string; text: string }
/** Port for sending email. An SMTP adapter can replace the demo one below. */
export interface Mailer { send(mail: Mail): Promise<void> }

/** DEMO mailer: saves each email as a text file, because the project runs without an email account. */
export class OutboxMailer implements Mailer {
  constructor(private readonly dir: string, private readonly logger: Logger) {}
  async send(mail: Mail): Promise<void> {
    await fs.mkdir(this.dir, { recursive: true });
    const file = path.join(this.dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);
    await fs.writeFile(file, `To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n`);
    this.logger.info(`Demo email saved: ${file}`);
  }
}
