CREATE TABLE "student_suspensions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "student_suspensions_order" CHECK ("ended_at" >= "started_at")
);
--> statement-breakpoint
CREATE INDEX "student_suspensions_student_idx" ON "student_suspensions" ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_suspensions_open_idx" ON "student_suspensions" ("student_id") WHERE "ended_at" IS NULL;--> statement-breakpoint
ALTER TABLE "student_suspensions" ADD CONSTRAINT "student_suspensions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_suspensions" ADD CONSTRAINT "student_suspensions_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Who is already suspended is left out of the expected sessions from now on.
-- `updated_at` is no start date: other edits change it.
INSERT INTO "student_suspensions" ("organization_id", "student_id", "started_at")
SELECT "organization_id", "id", now() FROM "students" WHERE "status" = 'SUSPENDED';
