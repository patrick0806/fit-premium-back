CREATE TYPE "exercise_category" AS ENUM('FREE_WEIGHT', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'ACCESSORY', 'CARDIO', 'MOBILITY');--> statement-breakpoint
CREATE TYPE "media_kind" AS ENUM('IMAGE', 'GIF', 'VIDEO');--> statement-breakpoint
CREATE TYPE "media_status" AS ENUM('PENDING', 'READY');--> statement-breakpoint
CREATE TYPE "muscle_group" AS ENUM('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'CORE', 'FULL_BODY');--> statement-breakpoint
CREATE TABLE "exercise_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid,
	"kind" "media_kind" NOT NULL,
	"content_type" varchar(50) NOT NULL,
	"size" integer NOT NULL,
	"status" "media_status" DEFAULT 'PENDING'::"media_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid,
	"catalog_key" varchar(80) UNIQUE,
	"name" varchar(120) NOT NULL,
	"muscle_group" "muscle_group" NOT NULL,
	"category" "exercise_category" NOT NULL,
	"instructions" varchar(2000),
	"video_url" varchar(500),
	"media_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercises_catalog_key_is_global" CHECK ("catalog_key" IS NULL OR "organization_id" IS NULL)
);
--> statement-breakpoint
CREATE INDEX "exercise_media_organization_idx" ON "exercise_media" ("organization_id");--> statement-breakpoint
CREATE INDEX "exercises_organization_idx" ON "exercises" ("organization_id");--> statement-breakpoint
CREATE INDEX "exercises_media_idx" ON "exercises" ("media_id");--> statement-breakpoint
ALTER TABLE "exercise_media" ADD CONSTRAINT "exercise_media_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_media_id_exercise_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "exercise_media"("id");