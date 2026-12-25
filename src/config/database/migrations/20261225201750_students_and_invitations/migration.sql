-- Fails with a readable message, and without printing any phone, when the
-- unique indexes below could not be created. See the README.
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM "users" WHERE "phone_number" IS NOT NULL GROUP BY "phone_number" HAVING count(*) > 1)
		OR EXISTS (SELECT 1 FROM "students" WHERE "phone_number" IS NOT NULL GROUP BY "organization_id", "phone_number" HAVING count(*) > 1)
	THEN
		RAISE EXCEPTION 'Repeated phone numbers: resolve them before migrating (query in the backend README)';
	END IF;
END $$;--> statement-breakpoint
CREATE TYPE "student_link_purpose" AS ENUM('INVITE_EMAIL', 'INVITE_WHATSAPP', 'PASSWORD_RESET');--> statement-breakpoint
CREATE TABLE "student_links" (
	"id" text PRIMARY KEY,
	"student_id" uuid NOT NULL,
	"purpose" "student_link_purpose" NOT NULL,
	"email" varchar(255) NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "student_access_code" varchar(12) DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "password" varchar(255);--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "activated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_student_access_code_key" UNIQUE("student_access_code");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_number_idx" ON "users" ("phone_number");--> statement-breakpoint
CREATE UNIQUE INDEX "students_organization_phone_idx" ON "students" ("organization_id","phone_number");--> statement-breakpoint
CREATE UNIQUE INDEX "student_links_student_purpose_idx" ON "student_links" ("student_id","purpose");--> statement-breakpoint
ALTER TABLE "student_links" ADD CONSTRAINT "student_links_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;