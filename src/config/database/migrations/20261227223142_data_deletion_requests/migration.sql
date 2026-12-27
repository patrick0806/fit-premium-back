CREATE TYPE "data_deletion_kind" AS ENUM('ORGANIZATION', 'STUDENT');--> statement-breakpoint
CREATE TABLE "data_deletion_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"kind" "data_deletion_kind" NOT NULL,
	"organization_id" uuid NOT NULL,
	"student_id" uuid,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scheduled_for" timestamp with time zone NOT NULL,
	"canceled_at" timestamp with time zone,
	"database_deleted_at" timestamp with time zone,
	"files_deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "data_deletion_requests_open_idx" ON "data_deletion_requests" ("organization_id") WHERE "kind" = 'ORGANIZATION' AND "canceled_at" IS NULL AND "database_deleted_at" IS NULL;