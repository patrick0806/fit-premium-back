CREATE TYPE "health_consent_scope" AS ENUM('MEASURES', 'ANAMNESIS');--> statement-breakpoint
ALTER TYPE "student_status" ADD VALUE 'ANAMNESIS_ONLY';--> statement-breakpoint
ALTER TYPE "student_link_purpose" ADD VALUE 'ANAMNESIS_INVITE';--> statement-breakpoint
CREATE TABLE "student_anamneses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"version" varchar(32) NOT NULL,
	"requested_at" timestamp with time zone NOT NULL,
	"answered_at" timestamp with time zone,
	"answers" jsonb
);
--> statement-breakpoint
ALTER TABLE "student_health_consents" ADD COLUMN "scope" "health_consent_scope" DEFAULT 'MEASURES'::"health_consent_scope" NOT NULL;--> statement-breakpoint
DROP INDEX "student_health_consents_open_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "student_health_consents_open_idx" ON "student_health_consents" ("student_id","scope") WHERE "withdrawn_at" IS NULL;--> statement-breakpoint
CREATE INDEX "student_anamneses_student_idx" ON "student_anamneses" ("student_id");--> statement-breakpoint
CREATE INDEX "student_anamneses_organization_idx" ON "student_anamneses" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_anamneses_waiting_idx" ON "student_anamneses" ("student_id") WHERE "answered_at" IS NULL;--> statement-breakpoint
ALTER TABLE "student_anamneses" ADD CONSTRAINT "student_anamneses_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_anamneses" ADD CONSTRAINT "student_anamneses_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;