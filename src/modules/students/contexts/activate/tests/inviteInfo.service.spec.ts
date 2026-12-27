import { describe, expect, it, vi } from 'vitest';
import { StudentLinkPurpose, StudentStatus } from '@config/database/schema';
import type {
  StudentLinksRepository,
  StudentsRepository,
} from '@shared/repository';
import type { StudentAccessService } from '@shared/students/studentAccess.service';
import { InviteInfoService } from '../inviteInfo.service';

const later = new Date(Date.now() + 60_000);
const student = {
  status: StudentStatus.PENDING,
  email: 'lia@example.com',
  phoneNumber: null,
};

describe('InviteInfoService', () => {
  const links = { findByToken: vi.fn() };
  const students = { findById: vi.fn().mockResolvedValue(student) };
  const service = new InviteInfoService(
    {
      find: vi.fn().mockResolvedValue({ id: 'org' }),
    } as unknown as StudentAccessService,
    links as unknown as StudentLinksRepository,
    students as unknown as StudentsRepository,
  );
  const link = (purpose: StudentLinkPurpose, expiresAt = later) =>
    links.findByToken.mockResolvedValue({
      purpose,
      expiresAt,
      studentId: 's',
      email: student.email,
    });

  it('tells the contact only for an anamnesis invite', async () => {
    link(StudentLinkPurpose.INVITE_EMAIL);
    await expect(service.execute('ana', 't')).resolves.toEqual({
      anamnesis: false,
    });
    link(StudentLinkPurpose.ANAMNESIS_INVITE);
    await expect(service.execute('ana', 't')).resolves.toMatchObject({
      anamnesis: true,
      email: student.email,
    });
    expect(students.findById).toHaveBeenCalledWith('org', 's');
  });

  it('refuses an expired link', async () => {
    link(StudentLinkPurpose.ANAMNESIS_INVITE, new Date(0));
    await expect(service.execute('ana', 't')).rejects.toMatchObject({
      response: { errorCode: 'link_invalid' },
    });
  });
});
