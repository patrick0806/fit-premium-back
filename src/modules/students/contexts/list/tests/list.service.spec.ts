import { describe, expect, it, vi } from 'vitest';
import { fakeStudent } from '../../tests/fakeStudent';
import { GetStudentService } from '../../get/get.service';
import { SaveStudentNotesService } from '../../notes/notes.service';
import { studentNotesSchema } from '../../notes/notes.schema';
import { DeleteStudentService } from '../../delete/delete.service';
import { ListStudentsService } from '../list.service';

const student = fakeStudent({ notes: 'joelho', password: 'hash' });
const links = { findByStudents: vi.fn().mockResolvedValue([]) };

describe('reading students', () => {
  it('lists without the note or the password, with the totals', async () => {
    const totals = { PENDING: 11, ACTIVE: 0, SUSPENDED: 0 };
    const service = new ListStudentsService(
      {
        list: vi.fn().mockResolvedValue({ rows: [student], total: 11 }),
        totalsByStatus: vi.fn().mockResolvedValue(totals),
      } as never,
      links as never,
    );

    const page = await service.execute('org', {
      search: '',
      sort: 'name',
      page: 2,
      pageSize: 10,
    } as never);

    expect(page).toMatchObject({ totalElements: 11, totalPages: 2, totals });
    expect(page.content[0]).not.toHaveProperty('notes');
    expect(JSON.stringify(page)).not.toMatch(/joelho|hash/);
  });

  it('shows the note, but not the password, of one student', async () => {
    const service = new GetStudentService(
      { findById: vi.fn().mockResolvedValue(student) } as never,
      links as never,
    );

    const detail = await service.execute('org', 's1');

    expect(detail.notes).toBe('joelho');
    expect(detail).not.toHaveProperty('password');
  });

  it('does not find a student of another organization', async () => {
    const service = new GetStudentService(
      { findById: vi.fn().mockResolvedValue(null) } as never,
      links as never,
    );

    await expect(service.execute('org', 's1')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('note and deletion', () => {
  it('keeps line breaks and limits the note to 5000 characters', () => {
    expect(studentNotesSchema.parse({ notes: ' a\r\nb ' }).notes).toBe('a\nb');
    const long = (size: number) =>
      studentNotesSchema.safeParse({ notes: 'a'.repeat(size) }).success;
    expect([long(5000), long(5001)]).toEqual([true, false]);
  });

  it('removes the note when the text is empty', async () => {
    const update = vi.fn().mockResolvedValue(student);

    await new SaveStudentNotesService({ update } as never).execute(
      'org',
      's1',
      '',
    );

    expect(update).toHaveBeenCalledWith('org', 's1', { notes: null });
  });

  it('does not save or delete for another organization', async () => {
    const repository = {
      update: vi.fn().mockResolvedValue(null),
      delete: vi.fn().mockResolvedValue(false),
    } as never;

    await expect(
      new SaveStudentNotesService(repository).execute('org', 's1', 'x'),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      new DeleteStudentService(repository).execute('org', 's1'),
    ).rejects.toMatchObject({ status: 404 });
  });
});
