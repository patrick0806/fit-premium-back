import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { ANAMNESIS_VERSION } from '@shared/constants/legal';
import type {
  AnamnesesRepository,
  StudentLinksRepository,
  StudentsRepository,
} from '@shared/repository';
import type { StudentAreaService } from '@shared/students/studentArea.service';
import { answersSchema, type AnswerDto } from '../../anamnesis.schema';
import { AnswerAnamnesisService } from '../answer/answer.service';
import { ListAnamnesesService } from '../list/list.service';
import { RequestAnamnesisService } from '../request/request.service';

const student = {
  id: 's',
  name: 'Lia Martins',
  email: 'lia@example.com',
  phoneNumber: '11987654321',
  status: StudentStatus.PENDING,
};
const principal = {
  kind: 'student' as const,
  id: 's',
  organizationId: 'org',
  anamnesisOnly: true,
};
const answers = {
  goal: 'MUSCLE',
  experience: 'NONE',
  daysPerWeek: 3,
  timePerWorkout: '30_TO_45',
  place: 'Academia',
  heartCondition: false,
  chestPain: false,
  dizziness: false,
  otherDisease: { has: false },
  pain: { has: true, detail: 'Joelho' },
  surgery: { has: false, detail: 'ignored' },
  medication: { has: false },
  onlySupervised: false,
  pregnancy: 'NOT_APPLICABLE',
  smoker: false,
};

describe('anamnesis', () => {
  const anamneses = { list: vi.fn(), request: vi.fn(), answer: vi.fn() };
  const students = { findById: vi.fn() };
  const links = { issue: vi.fn() };
  const area = { of: vi.fn() };
  const asked = () =>
    new RequestAnamnesisService(
      anamneses as unknown as AnamnesesRepository,
      students as unknown as StudentsRepository,
      links as unknown as StudentLinksRepository,
      area as unknown as StudentAreaService,
    ).execute('org', 's');

  beforeEach(() => {
    vi.resetAllMocks();
    students.findById.mockResolvedValue(student);
    links.issue.mockResolvedValue('tok');
    area.of.mockResolvedValue({
      brandName: 'Ana',
      address: 'https://x/p/ana/aluno',
      link: (page: string, token: string) => `https://x/${page}?token=${token}`,
    });
    anamneses.answer.mockResolvedValue(true);
    anamneses.list.mockResolvedValue([]);
  });

  it('sends an invite to who has no password yet', async () => {
    const { message } = await asked();

    expect(message).toContain('convite?token=tok');
    expect(message).not.toMatch(/saúde|Premium Fit/i);
    expect(anamneses.request).toHaveBeenCalledWith(
      'org',
      's',
      ANAMNESIS_VERSION,
      expect.any(Date),
    );
  });

  it('sends the page of the area to who already signs in', async () => {
    students.findById.mockResolvedValue({
      ...student,
      status: StudentStatus.ACTIVE,
    });

    expect((await asked()).message).toContain('/p/ana/aluno/anamnese');
    expect(links.issue).not.toHaveBeenCalled();
  });

  it.each([
    [null, 404],
    [{ ...student, status: StudentStatus.SUSPENDED }, 409],
    [{ ...student, phoneNumber: null }, 409],
  ])('refuses %o', async (found, status) => {
    students.findById.mockResolvedValue(found);

    await expect(asked()).rejects.toMatchObject({ status });
    expect(anamneses.request).not.toHaveBeenCalled();
  });

  it('lists only for a student of the organization', async () => {
    const list = new ListAnamnesesService(
      anamneses as unknown as AnamnesesRepository,
      students as unknown as StudentsRepository,
    );
    await expect(list.execute('org', 's')).resolves.toEqual({ records: [] });
    students.findById.mockResolvedValue(null);
    await expect(list.execute('org', 's')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('keeps only what was asked, and measures when informed', async () => {
    const service = new AnswerAnamnesisService(
      anamneses as unknown as AnamnesesRepository,
    );
    const body = (extra: object = {}): AnswerDto => ({
      consentVersion: ANAMNESIS_VERSION,
      answers: answersSchema.parse({ ...answers, ...extra }),
    });

    await service.execute(principal, body());
    const [, , saved] = anamneses.answer.mock.calls[0];
    expect(saved.measure).toBeNull();
    expect(saved.answers.surgery).toEqual({ has: false, detail: '' });

    await service.execute(principal, body({ weightKg: 70 }));
    expect(anamneses.answer.mock.calls[1][2].measure).toMatchObject({
      weightKg: 70,
      heightCm: null,
    });

    await expect(
      service.execute(principal, { ...body(), consentVersion: 'old' }),
    ).rejects.toMatchObject({ response: { errorCode: 'legal_outdated' } });
    anamneses.answer.mockResolvedValue(false);
    await expect(service.execute(principal, body())).rejects.toMatchObject({
      response: { errorCode: 'anamnesis_not_requested' },
    });
  });

  it('asks what a yes is about', () => {
    expect(
      answersSchema.safeParse({ ...answers, pain: { has: true } }).success,
    ).toBe(false);
    expect(answersSchema.safeParse({ ...answers, goal: 'OTHER' }).success).toBe(
      false,
    );
  });
});
