import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { CurrentOrganizationId } from '@shared/decorators/currentOrganizationId.decorator';
import { OrganizationRoute } from '@shared/decorators/organizationRoute.decorator';
import { CopyExerciseService } from './copy/copy.service';
import { CreateExerciseService } from './create/create.service';
import { DeleteExerciseService } from './delete/delete.service';
import {
  exerciseDetail,
  exerciseSchema,
  type ExerciseDto,
} from '@shared/exercises/exercise.schema';
import { GetExerciseService } from './get/get.service';
import {
  listExercisesResponse,
  listExercisesSchema,
  type ListExercisesDto,
} from '@shared/exercises/list.schema';
import { ListExercisesService } from './list/list.service';
import { UpdateExerciseService } from './update/update.service';

const detail = (status = 200) =>
  ApiResponse({ status, standardSchema: exerciseDetail });
const id = () => Param('id', ParseUUIDPipe);
const readOnly = () =>
  ApiForbiddenResponse({
    description: '`exercise_read_only` for a catalog exercise.',
  });

@ApiTags(API_TAGS.EXERCISES)
@ApiNotFoundResponse({ description: 'No such exercise for the organization.' })
@Controller()
export class ExercisesController {
  constructor(
    private readonly listService: ListExercisesService,
    private readonly getService: GetExerciseService,
    private readonly createService: CreateExerciseService,
    private readonly updateService: UpdateExerciseService,
    private readonly deleteService: DeleteExerciseService,
    private readonly copyService: CopyExerciseService,
  ) {}

  @ApiOperation({ summary: 'Catalog and own exercises, by name' })
  @ApiResponse({ status: 200, standardSchema: listExercisesResponse })
  @OrganizationRoute()
  @Get()
  list(
    @CurrentOrganizationId() organizationId: string,
    @Query({ schema: listExercisesSchema }) query: ListExercisesDto,
  ) {
    return this.listService.execute(organizationId, query);
  }

  @ApiOperation({ summary: 'Create an own exercise' })
  @detail(201)
  @ApiResponse({ status: 400, description: 'Invalid or `media_not_found`.' })
  @OrganizationRoute()
  @Post()
  async create(
    @CurrentOrganizationId() organizationId: string,
    @Body({ schema: exerciseSchema }) body: ExerciseDto,
  ) {
    const created = await this.createService.execute(organizationId, body);
    return this.getService.execute(organizationId, created.id);
  }

  @ApiOperation({ summary: 'One exercise' })
  @detail()
  @OrganizationRoute()
  @Get(':id')
  @Header('cache-control', 'no-store')
  get(
    @CurrentOrganizationId() organizationId: string,
    @id() exerciseId: string,
  ) {
    return this.getService.execute(organizationId, exerciseId);
  }

  @ApiOperation({
    summary: 'Replace an own exercise',
    description: 'Optional fields not sent are cleared.',
  })
  @detail()
  @readOnly()
  @OrganizationRoute()
  @Put(':id')
  async update(
    @CurrentOrganizationId() organizationId: string,
    @id() exerciseId: string,
    @Body({ schema: exerciseSchema }) body: ExerciseDto,
  ) {
    await this.updateService.execute(organizationId, exerciseId, body);
    return this.getService.execute(organizationId, exerciseId);
  }

  @ApiOperation({ summary: 'Delete an own exercise permanently' })
  @ApiNoContentResponse()
  @readOnly()
  @OrganizationRoute()
  @Delete(':id')
  @HttpCode(204)
  delete(
    @CurrentOrganizationId() organizationId: string,
    @id() exerciseId: string,
  ) {
    return this.deleteService.execute(organizationId, exerciseId);
  }

  @ApiOperation({ summary: 'Copy a catalog exercise to edit it' })
  @detail(201)
  @ApiConflictResponse({ description: '`exercise_not_global`.' })
  @OrganizationRoute()
  @Post(':id/copy')
  async copy(
    @CurrentOrganizationId() organizationId: string,
    @id() exerciseId: string,
  ) {
    const copy = await this.copyService.execute(organizationId, exerciseId);
    return this.getService.execute(organizationId, copy.id);
  }
}
