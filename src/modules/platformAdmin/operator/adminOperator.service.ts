import { randomBytes } from 'node:crypto';
import { UserRole } from '@config/database/schema';
import { ADMIN_ENROLLMENT_MS } from '@shared/platformAdmin/session';
import { emailSchema } from '@shared/validation/email.schema';
import type { AdminOperatorRepository } from './adminOperator.repository';

/** A message for the operator, not a fault. */
export class AdminCommandRefused extends Error {}

export interface Hasher {
  hash(password: string): Promise<string>;
}

/** Administrator accounts, which only the operator of the server manages. */
export class AdminOperatorService {
  constructor(
    private readonly repository: AdminOperatorRepository,
    private readonly hasher: Hasher,
  ) {}

  /** Answers the temporary password, which is not kept anywhere. */
  async create(
    email: string,
    name: string,
    now: Date = new Date(),
  ): Promise<string> {
    const address = emailSchema.safeParse(email);
    if (!address.success) {
      throw new AdminCommandRefused('Invalid email.');
    }
    if (name.trim().length < 2) {
      throw new AdminCommandRefused('Inform the name of the administrator.');
    }
    if (await this.repository.findByEmail(address.data)) {
      throw new AdminCommandRefused(
        'This email already has an account. Use another one, or admin:reset.',
      );
    }
    const password = temporaryPassword();
    await this.repository.create({
      email: address.data,
      name: name.trim(),
      passwordHash: await this.hasher.hash(password),
      enrollmentExpiresAt: deadline(now),
    });
    return password;
  }

  async disable(email: string): Promise<void> {
    await this.repository.disable(await this.adminId(email));
  }

  async reset(email: string, now: Date = new Date()): Promise<string> {
    const id = await this.adminId(email);
    const password = temporaryPassword();
    await this.repository.reset(
      id,
      await this.hasher.hash(password),
      deadline(now),
    );
    return password;
  }

  private async adminId(email: string): Promise<string> {
    const address = emailSchema.safeParse(email);
    const account = address.success
      ? await this.repository.findByEmail(address.data)
      : null;
    if (account?.role !== UserRole.ADMIN) {
      throw new AdminCommandRefused('There is no administrator with this email.');
    }
    return account.id;
  }
}

const deadline = (now: Date) => new Date(now.getTime() + ADMIN_ENROLLMENT_MS);

/** 144 random bits. */
const temporaryPassword = () => randomBytes(18).toString('base64url');
