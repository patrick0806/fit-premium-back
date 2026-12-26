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
import { CurrentUser } from '@nestjs/authentication';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { API_TAGS } from '@shared/constants';
import { AdminRoute } from '@shared/decorators/adminRoute.decorator';
import {
  exerciseDetail,
  exerciseSchema,
  type ExerciseDto,
} from '@shared/exercises/exercise.schema';
import { listExercisesResponse } from '@shared/exercises/list.schema';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { CreateCatalogExerciseService } from './create/create.service';
import { DeleteCatalogExerciseService } from './delete/delete.service';
import {
  importPreviewResponse,
  importPreviewSchema,
  importResponse,
  importSchema,
  listCatalogSchema,
  type ImportDto,
  type ImportPreviewDto,
  type ListCatalogDto,
} from './exercises.schema';
import { GetCatalogExerciseService } from './get/get.service';
import { ImportCatalogService } from './import/import.service';
import { ListCatalogService } from './list/list.service';
import { UpdateCatalogExerciseService } from './update/update.service';

const detail = (status = 200) =>
  ApiResponse({ status, standardSchema: exerciseDetail });
const id = () => Param('id', ParseUUIDPipe);

@ApiTags(API_TAGS.ADMIN)
@ApiNotFoundResponse({ description: 'No such global exercise.' })
@AdminRoute()
@Controller('exercises')
export class AdminExercisesController {
  constructor(
    private readonly listService: ListCatalogService,
    private readonly getService: GetCatalogExerciseService,
    private readonly createService: CreateCatalogExerciseService,
    private readonly updateService: UpdateCatalogExerciseService,
    private readonly deleteService: DeleteCatalogExerciseService,
    private readonly importService: ImportCatalogService,
  ) {}

  @ApiOperation({ summary: 'Global exercises, by name' })
  @ApiResponse({ status: 200, standardSchema: listExercisesResponse })
  @Get()
  list(@Query({ schema: listCatalogSchema }) query: ListCatalogDto) {
    return this.listService.execute(query);
  }

  @ApiOperation({ summary: 'What an import would do, saving nothing' })
  @ApiResponse({ status: 200, standardSchema: importPreviewResponse })
  @ApiUnprocessableEntityResponse({ description: '`catalog_invalid`.' })
  @Post('import/preview')
  @HttpCode(200)
  preview(@Body({ schema: importPreviewSchema }) body: ImportPreviewDto) {
    return this.importService.preview(body.items);
  }

  @ApiOperation({ summary: 'Confirm the import that was previewed' })
  @ApiResponse({ status: 200, standardSchema: importResponse })
  @ApiConflictResponse({ description: '`catalog_changed`.' })
  @Post('import')
  @HttpCode(200)
  apply(
    @CurrentUser() admin: AuthUser,
    @Body({ schema: importSchema }) body: ImportDto,
  ) {
    return this.importService.apply(body.items, body.fingerprint, admin.id);
  }

  @ApiOperation({ summary: 'One global exercise' })
  @detail()
  @Get(':id')
  @Header('cache-control', 'no-store')
  get(@id() exerciseId: string) {
    return this.getService.execute(exerciseId);
  }

  @ApiOperation({ summary: 'Create a global exercise' })
  @detail(201)
  @Post()
  async create(
    @CurrentUser() admin: AuthUser,
    @Body({ schema: exerciseSchema }) body: ExerciseDto,
  ) {
    const created = await this.createService.execute(body, admin.id);
    return this.getService.execute(created.id);
  }

  @ApiOperation({
    summary: 'Replace a global exercise',
    description: 'Optional fields not sent are cleared.',
  })
  @detail()
  @Put(':id')
  async update(
    @CurrentUser() admin: AuthUser,
    @id() exerciseId: string,
    @Body({ schema: exerciseSchema }) body: ExerciseDto,
  ) {
    await this.updateService.execute(exerciseId, body, admin.id);
    return this.getService.execute(exerciseId);
  }

  @ApiOperation({ summary: 'Remove a global exercise from the catalog' })
  @ApiNoContentResponse()
  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentUser() admin: AuthUser, @id() exerciseId: string) {
    return this.deleteService.execute(exerciseId, admin.id);
  }
}
