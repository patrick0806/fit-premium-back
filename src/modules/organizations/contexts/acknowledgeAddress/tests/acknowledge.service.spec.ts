import { describe, expect, it, vi } from 'vitest';
import type { OrganizationsRepository } from '@shared/repository';
import { AcknowledgeStudentAddressService } from '../acknowledge.service';

describe('AcknowledgeStudentAddressService', () => {
  it('clears the notice of the organization of the session', async () => {
    const clearStudentAddressNotice = vi.fn();
    const service = new AcknowledgeStudentAddressService({
      clearStudentAddressNotice,
    } as unknown as OrganizationsRepository);

    await service.execute('org');

    expect(clearStudentAddressNotice).toHaveBeenCalledWith('org');
  });
});
