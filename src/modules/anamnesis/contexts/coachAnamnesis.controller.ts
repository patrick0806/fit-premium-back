import {
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import {
  anamnesesResponse,
  anamnesisMessageResponse,
} from '../anamnesis.schema';
import { ListAnamnesesService } from './list/list.service';
import { RequestAnamnesisService } from './request/request.service';

const studentId = () => Param('studentId', ParseUUIDPipe);

@ApiTags(API_TAGS.STUDENTS)
@ApiNotFoundResponse({ description: 'No such student in the organization.' })
@Controller('organization/students/:studentId/anamnesis')
export class CoachAnamnesisController {
  constructor(
    private readonly listService: ListAnamnesesService,
    private readonly requestService: RequestAnamnesisService,
  ) {}

  @ApiOperation({ summary: 'Requests and answers of a student' })
  @ApiResponse({ status: 200, standardSchema: anamnesesResponse })
  @OrganizationRoute()
  @Get()
  @Header('cache-control', 'no-store')
  list(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
  ) {
    return this.listService.execute(organizationId, student);
  }

  @ApiOperation({
    summary: 'Ask for the anamnesis by the own WhatsApp',
    description: 'Returns the message to send. Sends nothing.',
  })
  @ApiResponse({ status: 200, standardSchema: anamnesisMessageResponse })
  @ApiConflictResponse({
    description: '`student_status_conflict` or `student_phone_required`.',
  })
  @OrganizationRoute()
  @Throttle({ default: { limit: 30, ttl: minutes(1) } })
  @Post()
  @HttpCode(200)
  @Header('cache-control', 'no-store')
  request(
    @CurrentOrganizationId() organizationId: string,
    @studentId() student: string,
  ) {
    return this.requestService.execute(organizationId, student);
  }
}
