import 'dotenv/config';
import { APP_GUARD } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  FileTemplateEngine,
  LogMailTransport,
  MailModule,
  ResendTransport,
} from '@nestjs/mail';
import { ThrottlerGuard, ThrottlerModule, minutes } from '@nestjs/throttler';
import { EnviromentSchema, EnviromentStage } from '@shared/interfaces';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AuthenticationModule } from '@nestjs/authentication';
import { fileURLToPath } from 'node:url';
import { RouterModule } from '@nestjs/core';
import { accountThrottler } from '@shared/guards/accountThrottle';
import { tokenIssuer } from '@shared/utils/tokenIssuer.util';
import { MailFailureLogger } from '@shared/mail/mailFailure.logger';
import { AuthorizationModule } from '@nestjs/authorization';
import { HealthModule } from '@modules/health/health.module';
import { AccessRecordsModule } from '@modules/accessRecords/accessRecords.module';
import { AuthModule } from '@modules/auth/auth.module';
import { PlatformAdminModule } from '@modules/platformAdmin/platformAdmin.module';
import { BrandModule } from '@modules/brand/brand.module';
import { PublicPagesModule } from '@modules/publicPages/publicPages.module';
import { OrganizationsModule } from '@modules/organizations/organizations.module';
import { StudentsModule } from '@modules/students/students.module';
import { ExercisesModule } from '@modules/exercises/exercises.module';
import { TrainingPlansModule } from '@modules/trainingPlans/trainingPlans.module';
import { TrainingSessionsModule } from '@modules/trainingSessions/trainingSessions.module';
import { AnamnesisModule } from '@modules/anamnesis/anamnesis.module';
import { MeasurementsModule } from '@modules/measurements/measurements.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { OverviewModule } from '@modules/overview/overview.module';
import { DataDeletionModule } from '@modules/dataDeletion/dataDeletion.module';
import { FilesModule } from '@modules/files/files.module';
import { StudentAuthModule } from '@modules/studentAuth/studentAuth.module';
import { StudentProfileModule } from '@modules/studentProfile/studentProfile.module';
import { StudentIdentityModule } from '@shared/students/studentIdentity.module';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { StorageModule } from '@nestjs/storage';
import { createStorageDisk } from '@config/storage/storageDisk.factory';

const databaseUrl = new URL('postgresql://localhost');
databaseUrl.hostname = process.env.DATABASE_HOST ?? 'localhost';
databaseUrl.port = process.env.DATABASE_PORT ?? '5432';
databaseUrl.username = process.env.DATABASE_USER ?? '';
databaseUrl.password = process.env.DATABASE_PASSWORD ?? '';
databaseUrl.pathname = `/${process.env.DATABASE_NAME ?? ''}`;

/**
 * So a slow or unreachable database fails a request instead of holding it, and
 * the pool, forever. The operator commands connect on their own, without these.
 */
const DATABASE_LIMITS = {
  max: 10,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 15_000,
  idle_in_transaction_session_timeout: 30_000,
};

/** Without a bucket, the application serves its own signed addresses. */
const servesFiles = (
  [EnviromentStage.DEVELOPMENT, EnviromentStage.TEST] as string[]
).includes(process.env.NODE_ENV ?? '');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: EnviromentSchema,
    }),
    DrizzleModule.forRoot({
      drizzle,
      connection: {
        connectionString: databaseUrl.toString(),
        ...DATABASE_LIMITS,
      },
    }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        disks: { files: createStorageDisk((name) => configService.get(name)) },
      }),
    }),
    // The default limit is per IP; `accountThrottler` only runs where declared.
    ThrottlerModule.forRoot([
      { ttl: minutes(1), limit: 100 },
      accountThrottler,
    ]),
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        from: configService.getOrThrow<string>('MAIL_FROM'),
        transport:
          configService.getOrThrow<string>('NODE_ENV') ===
            EnviromentStage.DEVELOPMENT ||
          configService.getOrThrow('NODE_ENV') === EnviromentStage.TEST
            ? new LogMailTransport()
            : new ResendTransport({
                apiKey: configService.getOrThrow<string>('RESEND_API_KEY'),
              }),
        templates: new FileTemplateEngine({
          dir: fileURLToPath(
            new URL('./shared/mail/templates', import.meta.url),
          ),
          layout: 'layout',
        }),
      }),
    }),
    AuthenticationModule.forRoot({
      accessToken: {
        key: process.env.JWT_SECRET!,
        issuer: tokenIssuer(process.env.APP_URL!),
        audience: 'web-app',
        ttl: '15m',
      },
      refreshToken: {
        ttl: '30d',
        absoluteTtl: '90d',
      },
      emailVerification: {
        url: process.env.APP_URL + '/verificar-email',
      },
      passwordReset: { url: `${process.env.APP_URL}/redefinir-senha` },
      // Only administrators have an authenticator. Required in `hml` and `prod`.
      mfa: {
        issuer: 'Premium Fit',
        encryption: process.env.MFA_ENCRYPTION_KEY
          ? { keys: [process.env.MFA_ENCRYPTION_KEY] }
          : false,
      },
    }),
    AuthorizationModule.forRoot(),
    HealthModule,
    AccessRecordsModule,
    AuthModule,
    StudentIdentityModule,
    StudentAuthModule,
    StudentProfileModule,
    OrganizationsModule,
    SubscriptionsModule,
    PlatformAdminModule,
    StudentsModule,
    BrandModule,
    PublicPagesModule,
    ExercisesModule,
    TrainingPlansModule,
    TrainingSessionsModule,
    MeasurementsModule,
    AnamnesisModule,
    OverviewModule,
    NotificationsModule,
    DataDeletionModule,
    ...(servesFiles ? [FilesModule] : []),
    RouterModule.register([
      { path: 'auth', module: AuthModule },
      { path: 'admin', module: PlatformAdminModule },
      { path: 'organization', module: OrganizationsModule },
      { path: 'student-auth', module: StudentAuthModule },
      { path: 'student', module: StudentProfileModule },
      { path: 'organization/students', module: StudentsModule },
      { path: 'organization/subscription', module: SubscriptionsModule },
      { path: 'organization/brand', module: BrandModule },
      { path: 'public', module: PublicPagesModule },
      { path: 'organization/exercises', module: ExercisesModule },
    ]),
  ],
  controllers: [],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    MailFailureLogger,
  ],
})
export class AppModule {}
