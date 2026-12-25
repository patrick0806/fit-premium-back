import { Module } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { ImageProcessor } from '@shared/media/imageProcessor';
import { OrganizationPolicy } from '@shared/polices';
import {
  ExerciseMediaRepository,
  ExercisesRepository,
} from '@shared/repository';
import { CopyExerciseService } from './contexts/copy/copy.service';
import { CreateExerciseService } from './contexts/create/create.service';
import { DeleteExerciseService } from './contexts/delete/delete.service';
import { ExercisesController } from './contexts/exercises.controller';
import { GetExerciseService } from './contexts/get/get.service';
import { ListExercisesService } from './contexts/list/list.service';
import { CompleteUploadService } from './contexts/media/complete/complete.service';
import { UploadExerciseImageService } from './contexts/media/image/image.service';
import { ExerciseMediaController } from './contexts/media/media.controller';
import { MediaStorageService } from './contexts/media/storage/storage.service';
import { CreateUploadService } from './contexts/media/upload/upload.service';
import { MediaUrlService } from './contexts/media/url/url.service';
import { UpdateExerciseService } from './contexts/update/update.service';

@Module({
  controllers: [ExerciseMediaController, ExercisesController],
  providers: [
    ExercisesRepository,
    ExerciseMediaRepository,
    OrganizationPolicy,
    ImageProcessor,
    MediaSigner,
    ListExercisesService,
    GetExerciseService,
    CreateExerciseService,
    UpdateExerciseService,
    DeleteExerciseService,
    CopyExerciseService,
    MediaStorageService,
    UploadExerciseImageService,
    CreateUploadService,
    CompleteUploadService,
    MediaUrlService,
  ],
})
export class ExercisesModule {}
