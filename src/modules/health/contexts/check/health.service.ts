
import { InjectDrizzle } from '@nestjs/drizzle';
import { Injectable } from '@nestjs/common';
import {
    HealthCheckService,
    HealthIndicatorService,
    type HealthCheckResult,
} from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

@Injectable()
export class HealthService {
    constructor(
        private readonly health: HealthCheckService,
        private readonly healthIndicator: HealthIndicatorService,
        @InjectDrizzle() private readonly db: NodePgDatabase,
    ) { }


    async execute(): Promise<HealthCheckResult> {
        return this.health.check([this.databaseCheck()]);
    }

    private databaseCheck() {
        return this.healthIndicator
            .check('database')
            .attempt(async () => {
                await this.db.execute(sql`SELECT 1`);
                return { message: 'Database connection is healthy' };
            })
            .withTimeout(5_000);
    }
}
