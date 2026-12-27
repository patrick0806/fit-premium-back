import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DueDeletionsService } from '../dueDeletions.service';

const { removeScheduled, deleteLeftoverFiles } = vi.hoisted(() => ({
  removeScheduled: vi.fn(),
  deleteLeftoverFiles: vi.fn(),
}));
vi.mock(
  '@modules/organizations/deletion/organizationDeletion.repository',
  () => ({
    OrganizationDeletionRepository: class {
      removeScheduled = removeScheduled;
    },
  }),
);
vi.mock('@modules/organizations/deletion/organizationDeletion.service', () => ({
  OrganizationDeletionService: class {
    deleteLeftoverFiles = deleteLeftoverFiles;
  },
}));

const requests = {
  dueIds: vi.fn(),
  pendingFiles: vi.fn(),
  filesDeleted: vi.fn(),
};
const mailer = { done: vi.fn() };
const job = new DueDeletionsService(
  requests as never,
  mailer as never,
  {} as never,
  {} as never,
);
const now = new Date('2027-01-03T12:00:00Z');

beforeEach(() => {
  vi.resetAllMocks();
  requests.dueIds.mockResolvedValue([]);
  requests.pendingFiles.mockResolvedValue([]);
});

describe('due deletions', () => {
  it('erases what came due and tells the owner', async () => {
    requests.dueIds.mockResolvedValue(['r1', 'r2']);
    removeScheduled
      .mockResolvedValueOnce({
        organizationId: 'org',
        emails: ['ana@example.com'],
      })
      // Canceled, or taken by another replica.
      .mockResolvedValueOnce(null);

    await job.execute(now);

    expect(removeScheduled).toHaveBeenCalledWith('r1', now);
    expect(mailer.done).toHaveBeenCalledOnce();
  });

  it('goes on after a failure and leaves the files for later', async () => {
    requests.dueIds.mockResolvedValue(['r1']);
    removeScheduled.mockRejectedValue(new Error('database'));
    requests.pendingFiles.mockResolvedValue([
      { id: 'r2', organizationId: 'a' },
      { id: 'r3', organizationId: 'b' },
    ]);
    deleteLeftoverFiles.mockRejectedValueOnce(new Error('storage'));

    await job.execute(now);

    expect(requests.filesDeleted).toHaveBeenCalledExactlyOnceWith('r3');
  });

  it('never throws, even without the database', async () => {
    requests.dueIds.mockRejectedValue(new Error('database'));

    await expect(job.execute(now)).resolves.toBeUndefined();
  });

  it('runs when the application starts and stops with it', async () => {
    await job.onApplicationBootstrap();
    job.onModuleDestroy();

    expect(requests.dueIds).toHaveBeenCalledOnce();
  });
});
