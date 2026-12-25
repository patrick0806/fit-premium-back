CREATE TYPE "subscription_plan" AS ENUM('BASIC', 'STANDARD');--> statement-breakpoint
CREATE TYPE "student_status" AS ENUM('PENDING', 'ACTIVE', 'SUSPENDED');--> statement-breakpoint
CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"phone_number" varchar(20),
	"status" "student_status" DEFAULT 'PENDING'::"student_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "plan" "subscription_plan" DEFAULT 'BASIC'::"subscription_plan" NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "students_organization_email_idx" ON "students" ("organization_id","email");--> statement-breakpoint
CREATE INDEX "students_organization_status_idx" ON "students" ("organization_id","status");--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;