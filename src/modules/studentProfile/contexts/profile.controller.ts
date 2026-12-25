import { Body, Controller, Get, HttpCode, Patch, Put } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentRoute } from '@shared/decorators/studentRoute.decorator';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { StudentContactService } from './contact/contact.service';
import { StudentProfileService } from './me/me.service';
import {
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
  ) {}

  @ApiOperation({ summary: 'Own student data' })
  @profile()
  @StudentRoute()
  @Get('me')
  me(@CurrentStudent() student: StudentPrincipal) {
    return this.profileService.execute(student);
  }

  @ApiOperation({ summary: 'Change the own name' })
  @profile()
  @StudentRoute()
  @Patch('me')
  async rename(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileDto,
  ) {
    await this.profileService.rename(student, body.name);
    return this.profileService.execute(student);
  }

  @ApiOperation({ summary: 'Change the own email and phone' })
  @profile()
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @ApiConflictResponse({
    description: '`student_email_taken` or `student_phone_taken`.',
  })
  @StudentRoute()
  @SessionThrottle(5, minutes(10))
  @HttpCode(200)
  @Put('me/contact')
  async contact(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: studentContactSchema }) body: StudentContactDto,
  ) {
    await this.contactService.execute(student, {
      email: body.email,
      phoneNumber: body.phoneNumber,
      currentPassword: body.currentPassword,
    });
    return this.profileService.execute(student);
  }
}
