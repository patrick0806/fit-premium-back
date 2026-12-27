import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { StudentStatus } from '@config/database/schema';
import { StudentsRepository } from '@shared/repository/students.repository';
import { signsIn } from './signsIn';
import { studentIdOf } from './subject';
import { tokenIssuer } from '@shared/utils/tokenIssuer.util';
import { STUDENT_AUDIENCE } from './studentToken';

/** Who is signed in on a student route. */
export interface StudentPrincipal {
  kind: 'student';
  id: string;
  organizationId: string;
  /** Reaches only the account and the anamnesis. */
  anamnesisOnly: boolean;
}

/**
 * Loads the student on every request, so a suspension or a deletion takes
 * effect before the access token expires.
 */
@Injectable()
export class StudentAuthProvider extends JwtBearerProvider<StudentPrincipal> {
  constructor(
    private readonly studentsRepository: StudentsRepository,
    registry: AuthenticationRegistry,
    config: ConfigService,
  ) {
    super({
      key: config.getOrThrow<string>('JWT_SECRET'),
      issuer: tokenIssuer(config.getOrThrow<string>('APP_URL')),
      audience: STUDENT_AUDIENCE,
    });
    // After the owner provider: only student routes ask for this one.
    registry.registerProvider(this, { order: 1 });
  }

  protected async validate(
    claims: JwtClaims,
  ): Promise<StudentPrincipal | null> {
    const studentId = studentIdOf(claims.sub);
    if (!studentId) {
      return null;
    }
    const student = await this.studentsRepository.findForSession(studentId);
    if (!student || !signsIn(student.status)) {
      return null;
    }
    return {
      kind: 'student',
      id: student.id,
      organizationId: student.organizationId,
      anamnesisOnly: student.status === StudentStatus.ANAMNESIS_ONLY,
    };
  }
}
