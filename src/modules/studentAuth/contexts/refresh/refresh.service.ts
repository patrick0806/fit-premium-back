import { Injectable } from '@nestjs/common';
import { RefreshTokenError } from '@nestjs/authentication';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository';
import { StudentTokenService } from '@shared/students/studentToken.service';
import { studentIdOf } from '@shared/students/subject';
import { subjectOf } from '@shared/utils/subjectOf.util';

@Injectable()
export class StudentRefreshService {
  constructor(
    private readonly tokenService: StudentTokenService,
    private readonly studentsRepository: StudentsRepository,
  ) {}

  /**
   * Rotates the refresh token. A token of an owner, or of a student who is not
   * active anymore, ends its session. A blocked organization keeps it: the
   * operations are refused until it is open again.
   */
  async execute(refreshToken: string) {
    const pair = await this.tokenService.refresh(refreshToken);
    const studentId = studentIdOf(subjectOf(pair.accessToken));
    const student =
      studentId && (await this.studentsRepository.findForSession(studentId));
    if (!student || student.status !== StudentStatus.ACTIVE) {
      await this.tokenService.revoke(pair.refreshToken);
      throw new RefreshTokenError('invalid');
    }
    return pair;
  }
}
