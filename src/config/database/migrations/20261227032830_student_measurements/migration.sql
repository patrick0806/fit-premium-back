CREATE TYPE "measurement_author" AS ENUM('COACH', 'STUDENT');--> statement-breakpoint
CREATE TABLE "student_health_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"version" varchar(32) NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL,
	"withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "student_measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"day" date NOT NULL,
	"weight_kg" numeric(4,1),
	"height_cm" numeric(4,1),
	"waist_cm" numeric(4,1),
	"hip_cm" numeric(4,1),
	"chest_cm" numeric(4,1),
	"arm_cm" numeric(4,1),
	"thigh_cm" numeric(4,1),
	"author" "measurement_author" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_measurements_any" CHECK (num_nonnulls("weight_kg", "height_cm", "waist_cm", "hip_cm",
        "chest_cm", "arm_cm", "thigh_cm") > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "student_health_consents_open_idx" ON "student_health_consents" ("student_id") WHERE "withdrawn_at" IS NULL;--> statement-breakpoint
CREATE INDEX "student_measurements_student_idx" ON "student_measurements" ("student_id","day");--> statement-breakpoint
CREATE INDEX "student_measurements_organization_idx" ON "student_measurements" ("organization_id");--> statement-breakpoint
ALTER TABLE "student_health_consents" ADD CONSTRAINT "student_health_consents_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_health_consents" ADD CONSTRAINT "student_health_consents_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_measurements" ADD CONSTRAINT "student_measurements_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_measurements" ADD CONSTRAINT "student_measurements_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;