import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { DeleteStudentService } from './delete/delete.service';
import { GetStudentService } from './get/get.service';
import { ResendInviteService } from './invite/resend.service';
import { WhatsappInviteService } from './invite/whatsapp.service';
import {
  listStudentsResponse,
  listStudentsSchema,
  type ListStudentsDto,
} from './list/list.schema';
import { ListStudentsService } from './list/list.service';
import { studentNotesSchema, type StudentNotesDto } from './notes/notes.schema';
import { SaveStudentNotesService } from './notes/notes.service';
import { ReactivateStudentService } from './reactivate/reactivate.service';
import {
  registerStudentSchema,
  studentWithInviteResponse,
  type RegisterStudentDto,
} from './register/register.schema';
import { RegisterStudentService } from './register/register.service';
import { studentDetail } from './studentView';
import { SuspendStudentService } from './suspend/suspend.service';
import {
  updateStudentSchema,
  type UpdateStudentDto,
} from './update/update.schema';
import { UpdateStudentService } from './update/update.service';

const detail = () =>
  ApiResponse({ status: 200, standardSchema: studentDetail });
const id = () => Param('id', ParseUUIDPipe);

@ApiTags(API_TAGS.STUDENTS)
@ApiNotFoundResponse({ description: 'No such student in the organization.' })
@Controller()
export class StudentsController {
  constructor(
    private readonly listService: ListStudentsService,
    private readonly getService: GetStudentService,
    private readonly registerService: RegisterStudentService,
    private readonly updateService: UpdateStudentService,
    private readonly notesService: SaveStudentNotesService,
    private readonly resendService: ResendInviteService,
    private readonly whatsappService: WhatsappInviteService,
    private readonly suspendService: SuspendStudentService,
    private readonly reactivateService: ReactivateStudentService,
    private readonly deleteService: DeleteStudentService,
  ) {}

  @ApiOperation({ summary: 'Students of the organization' })
  @ApiResponse({ status: 200, standardSchema: listStudentsResponse })
  @OrganizationRoute()
  @Get()
  list(
    @CurrentOrganizationId() organizationId: string,
    @Query({ schema: listStudentsSchema }) query: ListStudentsDto,
  ) {
    return this.listService.execute(organizationId, query);
  }

  @ApiOperation({
    summary: 'Register a student and send the invite',
    description:
      'Needs a free seat, though a pending student takes none. `forAnamnesis` waives it.',
  })
  @ApiResponse({ status: 201, standardSchema: studentWithInviteResponse })
  @ApiConflictResponse({
    description:
      '`student_limit_reached`, `student_email_taken` or `student_phone_taken`.',
  })
  @OrganizationRoute()
  @Throttle({ default: { limit: 30, ttl: minutes(1) } })
  @Post()
  async register(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: registerStudentSchema }) body: RegisterStudentDto,
  ) {
    const { id: studentId, inviteSent } = await this.registerService.execute(
      organizationId,
      {
        name: body.name,
        email: body.email,
        phoneNumber: body.phoneNumber,
      },
      { forAnamnesis: body.forAnamnesis },
    );
    const student = await this.getService.execute(organizationId, studentId);
    return { ...student, inviteSent };
  }

  @ApiOperation({ summary: 'One student' })
  @detail()
  @OrganizationRoute()
  @Get(':id')
  get(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    return this.getService.execute(organizationId, studentId);
  }

  @ApiOperation({
    summary: 'Edit name and, while pending, email and phone',
    description: 'A new email cancels the invites and sends another.',
  })
  @ApiResponse({ status: 200, standardSchema: studentWithInviteResponse })
  @ApiConflictResponse({
    description:
      '`student_contact_locked`, `student_email_taken` or `student_phone_taken`.',
  })
  @OrganizationRoute()
  @Patch(':id')
  async update(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
    @Body({ schema: updateStudentSchema }) body: UpdateStudentDto,
  ) {
    const result = await this.updateService.execute(
      organizationId,
      studentId,
      body,
    );
    const student = await this.getService.execute(organizationId, studentId);
    return { ...student, ...result };
  }

  @ApiOperation({ summary: 'Save the internal note' })
  @detail()
  @OrganizationRoute()
  @Put(':id/notes')
  async notes(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
    @Body({ schema: studentNotesSchema }) body: StudentNotesDto,
  ) {
    await this.notesService.execute(organizationId, studentId, body.notes);
    return this.getService.execute(organizationId, studentId);
  }

  @ApiOperation({ summary: 'Send the invite again by email' })
  @ApiConflictResponse({ description: '`student_status_conflict`.' })
  @ApiResponse({ status: 429, description: '`invite_too_soon`.' })
  @OrganizationRoute()
  @Throttle({ default: { limit: 30, ttl: minutes(1) } })
  @Post(':id/invite')
  @HttpCode(200)
  async resend(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    const result = await this.resendService.execute(organizationId, studentId);
    const student = await this.getService.execute(organizationId, studentId);
    return { ...student, ...result };
  }

  @ApiOperation({
    summary: 'Invite to send from the own WhatsApp',
    description: 'Creates a link and returns the message. Sends nothing.',
  })
  @ApiConflictResponse({
    description: '`student_status_conflict` or `student_phone_required`.',
  })
  @OrganizationRoute()
  @Post(':id/invite/whatsapp')
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  whatsapp(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    return this.whatsappService.execute(organizationId, studentId);
  }

  @ApiOperation({ summary: 'Suspend an active student' })
  @detail()
  @ApiConflictResponse({ description: '`student_status_conflict`.' })
  @OrganizationRoute()
  @Post(':id/suspend')
  @HttpCode(200)
  async suspend(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    await this.suspendService.execute(organizationId, studentId);
    return this.getService.execute(organizationId, studentId);
  }

  @ApiOperation({ summary: 'Reactivate a suspended student' })
  @detail()
  @ApiConflictResponse({
    description: '`student_status_conflict` or `student_limit_reached`.',
  })
  @OrganizationRoute()
  @Post(':id/reactivate')
  @HttpCode(200)
  async reactivate(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    await this.reactivateService.execute(organizationId, studentId);
    return this.getService.execute(organizationId, studentId);
  }

  @ApiOperation({
    summary: 'Delete permanently',
    description: 'Record, note, password, links and sessions. No recovery.',
  })
  @ApiNoContentResponse()
  @OrganizationRoute()
  @Delete(':id')
  @HttpCode(204)
  delete(
    @CurrentOrganizationId() organizationId: string,
    @id() studentId: string,
  ) {
    return this.deleteService.execute(organizationId, studentId);
  }
}
