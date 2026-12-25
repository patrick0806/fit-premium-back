import { Public } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  type HealthCheckResult,
} from '@nestjs/terminus';
import { HealthService } from './health.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly service: HealthService,
  ) { }

  @Get()
  @HealthCheck()
  handler(): Promise<HealthCheckResult> {
    return this.service.execute();
  }
}
