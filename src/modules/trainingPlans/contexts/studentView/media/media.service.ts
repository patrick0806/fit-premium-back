import { Injectable, NotFoundException } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  ExerciseMediaRepository,
  TrainingPlansRepository,
} from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';

/** The same answer for another student's exercise and for one without a file. */
const notFound = () =>
  new NotFoundException('Media not found', { errorCode: 'media_not_found' });

@Injectable()
export class ViewOwnMediaService {
  constructor(
    private readonly plansRepository: TrainingPlansRepository,
    private readonly mediaRepository: ExerciseMediaRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute({ organizationId, id }: StudentPrincipal, itemId: string) {
    const item = await this.plansRepository.findStudentItem(
      organizationId,
      id,
      itemId,
    );
    if (!item?.mediaId) throw notFound();
    const media = await this.mediaRepository.findVisible(
      organizationId,
      item.mediaId,
    );
    if (!media) throw notFound();
    const { kind, animation, url, expiresAt } =
      await this.signer.sign(media);
    return { kind, animation, url, expiresAt };
  }
}
