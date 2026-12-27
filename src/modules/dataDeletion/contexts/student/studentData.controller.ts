import { Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes } from '@nestjs/throttler';
import type { FastifyReply } from 'fastify';
import { API_TAGS } from '@shared/constants';
import { CurrentStudent } from '@shared/decorators/currentStudent.decorator';
import { StudentAccountRoute } from '@shared/decorators/studentRoute.decorator';
import { SessionThrottle } from '@shared/guards/accountThrottle';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { studentRefreshCookie } from '@shared/utils/refreshCookie.util';
import {
  dataExportResponse,
  passwordConfirmationSchema,
  type PasswordConfirmationDto,
} from '../../dataDeletion.schema';
import { StudentSelfDeletionService } from './studentSelfDeletion.service';

@ApiTags(API_TAGS.STUDENT)
@Controller('student/me')
export class StudentDataController {
  constructor(private readonly service: StudentSelfDeletionService) {}

  @ApiOperation({
    summary: 'Delete the own account',
    description: 'Immediate and permanent, in this organization only.',
  })
  @ApiNoContentResponse()
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @StudentAccountRoute()
  @SessionThrottle(5, minutes(10))
  @HttpCode(204)
  @Post('deletion')
  async delete(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: passwordConfirmationSchema }) body: PasswordConfirmationDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.service.delete(student, body.currentPassword);
    studentRefreshCookie.clear(reply);
  }

  @ApiOperation({ summary: 'Download the own data' })
  @ApiResponse({ status: 200, standardSchema: dataExportResponse })
  @ApiResponse({ status: 422, description: '`password_incorrect`.' })
  @StudentAccountRoute()
  @SessionThrottle(5, minutes(10))
  @HttpCode(200)
  @Post('data-export')
  export(
    @CurrentStudent() student: StudentPrincipal,
    @Body({ schema: passwordConfirmationSchema }) body: PasswordConfirmationDto,
  ) {
    return this.service.export(student, body.currentPassword);
  }
}
