import { describe, expect, it, vi } from 'vitest';
import { UserRole } from '@config/database/schema';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { MeService } from '../me.service';

const user = {
  id: 'user-1',
  organizationId: 'org-1',
  name: 'Ana Souza',
  email: 'ana@example.com',
  emailVerified: false,
  phoneNumber: '11987654321',
  cref: '094821GSP',
  role: UserRole.USER,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
} as AuthUser;

describe('MeService', () => {
  it('returns the identity of the account and nothing else', async () => {
    const legal = { pending: vi.fn().mockResolvedValue([]) };
    // A hash never reaches the service; it is added here to prove it cannot leak.
    const result = await new MeService(legal as never).execute({
      ...user,
      password: 'hash',
    } as AuthUser);

    expect(result).toEqual({
      id: 'user-1',
      name: 'Ana Souza',
      email: 'ana@example.com',
      emailVerified: false,
      phoneNumber: '11987654321',
      cref: '094821GSP',
      pendingDocuments: [],
    });
    expect(legal.pending).toHaveBeenCalledWith({ userId: 'user-1' });
  });
});
