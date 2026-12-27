import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentAccountRoute } from '@shared/decorators/studentRoute.decorator';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import {
  acceptDocumentsSchema,
  type AcceptDocumentsDto,
} from '@shared/legal/legal.schema';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { StudentTokenService } from '@shared/students/studentToken.service';
import { studentSubject } from '@shared/students/subject';
import { studentRefreshCookie } from '@shared/utils/refreshCookie.util';
import {
  changePasswordSchema,
  newSessionResponse,
  type ChangePasswordDto,
} from '@shared/validation/password.schema';
import { ChangeStudentPasswordService } from './password/password.service';
import { StudentContactService } from './contact/contact.service';
import { StudentProfileService } from './me/me.service';
import {
  studentContactResponse,
  studentContactSchema,
  studentProfileResponse,
  updateProfileSchema,
  type StudentContactDto,
  type UpdateProfileDto,
} from './profile.schema';

const profile = () =>
  ApiResponse({ status: 200, standardSchema: studentProfileResponse });

@ApiTags(API_TAGS.STUDENT)
@Controller()
export class StudentProfileController {
  constructor(
    private readonly profileService: StudentProfileService,
    private readonly contactService: StudentContactService,
    private readonly tokenService: StudentTokenService,
    private readonly legalService: LegalAcceptanceService,
    private readonly passwordService: ChangeStudentPasswordService,
  ) {}

  @ApiOperation({ summary: 'Own student data' })
  @profile()
  @StudentAccountRoute()
  @Get('me')
  me(@CurrentStudent() student: StudentPrincipal) {
    return this.profileService.execute(student);
  }

  @ApiOperation({ summary: 'Accept the current legal documents' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: '`legal_outdated`.' })
  @StudentAccountRoute()
  @HttpCode(204)
  @Post('me/legal-acceptances')
  accept(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: acceptDocumentsSchema }) body: AcceptDocumentsDto,
  ) {
    return this.legalService.accept({ studentId: student.id }, body.documents);
  }

  @ApiOperation({ summary: 'Change the own name' })
  @profile()
  @StudentAccountRoute()
  @Patch('me')
  async rename(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileDto,
  ) {
    await this.profileService.rename(student, body.name);
    return this.profileService.execute(student);
  }

  @ApiOperation({
    summary: 'Change the own email and phone',
    description:
      'A change ends the other sessions and returns a new access token for this one.',
  })
  @ApiResponse({ status: 200, standardSchema: studentContactResponse })
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @ApiConflictResponse({
    description: '`student_email_taken` or `student_phone_taken`.',
  })
  @StudentAccountRoute()
  @SessionThrottle(5, minutes(10))
  @HttpCode(200)
  @Put('me/contact')
  async contact(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: studentContactSchema }) body: StudentContactDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const changed = await this.contactService.execute(student, {
      email: body.email,
      phoneNumber: body.phoneNumber,
      currentPassword: body.currentPassword,
    });
    const profile = await this.profileService.execute(student);
    if (!changed) {
      return profile;
    }
    const tokens = await this.tokenService.issue(studentSubject(student.id), {
      method: 'password',
    });
    studentRefreshCookie.set(reply, tokens.refreshToken);
    return {
      ...profile,
      accessToken: tokens.accessToken,
      expiresIn: tokens.expiresIn,
    };
  }

  @ApiOperation({
    summary: 'Change the own password',
    description:
      'Ends the other sessions and reset links, and returns a new access token for this one.',
  })
  @ApiResponse({ status: 200, standardSchema: newSessionResponse })
  @ApiResponse({
    status: 422,
    description: '`password_incorrect` or `password_unchanged`.',
  })
  @StudentAccountRoute()
  @SessionThrottle(5, minutes(10))
  @Put('me/password')
  async password(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.passwordService.execute(student, body);
    const tokens = await this.tokenService.issue(studentSubject(student.id), {
      method: 'password',
    });
    studentRefreshCookie.set(reply, tokens.refreshToken);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }
}
