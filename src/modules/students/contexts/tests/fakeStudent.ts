import { StudentStatus, type Student } from '@config/database/schema';

export const fakeStudent = (changes: Partial<Student> = {}): Student => ({
  id: 's1',
  organizationId: 'org',
  name: 'João Lima',
  email: 'joao@example.com',
  phoneNumber: '11987654321',
  password: null,
  notes: null,
  activatedAt: null,
  status: StudentStatus.PENDING,
  createdAt: new Date('2026-01-10T12:00:00Z'),
  updatedAt: new Date('2026-01-10T12:00:00Z'),
  ...changes,
});

export const AREA = {
  brandName: 'Studio Ana',
  address: 'https://app.test/p/abc123abc123/aluno',
  link: (page: string, token: string) =>
    `https://app.test/p/abc123abc123/aluno/${page}?token=${token}`,
};
