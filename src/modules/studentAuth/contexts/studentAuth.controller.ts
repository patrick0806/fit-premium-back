import { InviteInfoService } from '@modules/students/contexts/activate/inviteInfo.service';
import {
  Body,
  Controller,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Public, RefreshTokenError } from '@nestjs/authentication';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { ActivateStudentService } from '@modules/students/contexts/activate/activate.service';
import { API_TAGS } from '@shared/constants';
import { AccountThrottle } from '@shared/guards/accountThrottle';
import { StudentTokenService } from '@shared/students/studentToken.service';
import { studentSubject } from '@shared/students/subject';
import { studentRefreshCookie } from '@shared/utils/refreshCookie.util';
import { StudentPasswordForgotService } from './passwordForgot/passwordForgot.service';
import { StudentPasswordResetService } from './passwordReset/passwordReset.service';
import { StudentRefreshService } from './refresh/refresh.service';
import { StudentSignInService } from './signIn/signIn.service';
import {
  acceptInviteSchema,
  inviteInfoSchema,
  type InviteInfoDto,
  studentForgotSchema,
  studentResetSchema,
  studentSignInSchema,
  type AcceptInviteDto,
  type StudentForgotDto,
  type StudentResetDto,
  type StudentSignInDto,
} from './studentAuth.schema';

@ApiTags(API_TAGS.STUDENT_AUTH)
@Public()
@Controller()
export class StudentAuthController {
  constructor(
    private readonly activateService: ActivateStudentService,
    private readonly inviteInfoService: InviteInfoService,
    private readonly signInService: StudentSignInService,
    private readonly refreshService: StudentRefreshService,
    private readonly forgotService: StudentPasswordForgotService,
    private readonly resetService: StudentPasswordResetService,
    private readonly tokenService: StudentTokenService,
  ) {}

  @ApiOperation({
    summary: 'Create the password from an invite',
    description:
      'Activates the student, records the acceptance of the documents and signs them in. `link_invalid`, `access_unavailable` or `legal_outdated` otherwise, keeping the link.',
  })
  @Post('accept-invite')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: minutes(10) } })
  async acceptInvite(
    @Body({ schema: acceptInviteSchema }) body: AcceptInviteDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const student = await this.activateService.execute({
      slug: body.slug,
      token: body.token,
      password: body.password,
      termsVersion: body.termsVersion,
      privacyVersion: body.privacyVersion,
      email: body.email,
      phoneNumber: body.phoneNumber,
    });
    return {
      ...(await this.startSession(student.id, reply)),
      email: student.email,
      phoneNumber: student.phoneNumber,
    };
  }

  @ApiOperation({ summary: 'What the invite of this link asks' })
  @Post('invite-info')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: minutes(10) } })
  inviteInfo(@Body({ schema: inviteInfoSchema }) body: InviteInfoDto) {
    return this.inviteInfoService.execute(body.slug, body.token);
  }

  @ApiOperation({ summary: 'Student login with email or phone' })
  @Post('sign-in')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: minutes(10) } })
  @AccountThrottle(5, minutes(10))
  async signIn(
    @Body({ schema: studentSignInSchema }) body: StudentSignInDto,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const student = await this.signInService.execute(
      body.slug,
      body.login,
      body.password,
    );
    return this.startSession(student.id, reply);
  }

  @ApiOperation({ summary: 'Renew the student access' })
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: minutes(1) } })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = studentRefreshCookie.read(request);
    try {
      if (!token) {
        throw new RefreshTokenError('invalid');
      }
      const pair = await this.refreshService.execute(token);
      studentRefreshCookie.set(reply, pair.refreshToken);
      return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        studentRefreshCookie.clear(reply);
        throw new UnauthorizedException('Session expired');
      }
      throw error;
    }
  }

  @ApiOperation({ summary: 'Student logout', description: 'Always 204.' })
  @Post('sign-out')
  @HttpCode(204)
  async signOut(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = studentRefreshCookie.read(request);
    if (token) {
      await this.tokenService.revoke(token);
    }
    studentRefreshCookie.clear(reply);
  }

  @ApiOperation({
    summary: 'Ask for a new student password',
    description: 'Answers the same whether the account exists or not.',
  })
  @Post('password/forgot')
  @HttpCode(202)
  @Throttle({ default: { limit: 10, ttl: minutes(15) } })
  @AccountThrottle(3, minutes(15))
  forgot(@Body({ schema: studentForgotSchema }) body: StudentForgotDto): void {
    void this.forgotService.execute(body.slug, body.email);
  }

  @ApiOperation({ summary: 'New student password from the link' })
  @Post('password/reset')
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: minutes(15) } })
  reset(@Body({ schema: studentResetSchema }) body: StudentResetDto) {
    return this.resetService.execute(body.slug, body.token, body.password);
  }

  private async startSession(studentId: string, reply: FastifyReply) {
    const tokens = await this.tokenService.issue(studentSubject(studentId), {
      method: 'password',
    });
    studentRefreshCookie.set(reply, tokens.refreshToken);
    return { accessToken: tokens.accessToken, expiresIn: tokens.expiresIn };
  }
}
