CREATE TYPE "exercise_target" AS ENUM('REPS', 'DURATION', 'FAILURE');--> statement-breakpoint
CREATE TABLE "student_training_frequencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"weekly_frequency" integer,
	"effective_from" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_training_frequencies_range" CHECK ("weekly_frequency" BETWEEN 1 AND 7)
);
--> statement-breakpoint
CREATE TABLE "training_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"workout_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"exercise_id" uuid,
	"name" varchar(120) NOT NULL,
	"muscle_group" "muscle_group" NOT NULL,
	"category" "exercise_category" NOT NULL,
	"instructions" varchar(2000),
	"video_url" varchar(500),
	"media_id" uuid,
	"sets" integer NOT NULL,
	"target" "exercise_target" NOT NULL,
	"reps_min" integer,
	"reps_max" integer,
	"duration_seconds" integer,
	"load_kg" numeric(5,2),
	"rest_seconds" integer,
	"notes" varchar(500),
	CONSTRAINT "training_exercises_target" CHECK (("target" = 'REPS' AND "reps_min" IS NOT NULL AND "duration_seconds" IS NULL AND ("reps_max" IS NULL OR "reps_max" >= "reps_min"))
        OR ("target" = 'DURATION' AND "duration_seconds" IS NOT NULL AND "reps_min" IS NULL AND "reps_max" IS NULL)
        OR ("target" = 'FAILURE' AND "duration_seconds" IS NULL AND "reps_min" IS NULL AND "reps_max" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "training_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid,
	"name" varchar(80) NOT NULL,
	"revision" uuid DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "training_workouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"plan_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"name" varchar(80)
);
--> statement-breakpoint
CREATE INDEX "student_training_frequencies_student_idx" ON "student_training_frequencies" ("student_id","effective_from");--> statement-breakpoint
CREATE INDEX "training_exercises_workout_idx" ON "training_exercises" ("workout_id");--> statement-breakpoint
CREATE INDEX "training_exercises_media_idx" ON "training_exercises" ("media_id");--> statement-breakpoint
CREATE INDEX "training_exercises_exercise_idx" ON "training_exercises" ("exercise_id");--> statement-breakpoint
CREATE INDEX "training_plans_organization_idx" ON "training_plans" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "training_plans_student_idx" ON "training_plans" ("student_id");--> statement-breakpoint
CREATE INDEX "training_workouts_plan_idx" ON "training_workouts" ("plan_id");--> statement-breakpoint
ALTER TABLE "student_training_frequencies" ADD CONSTRAINT "student_training_frequencies_27vkyw9cti7q_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "student_training_frequencies" ADD CONSTRAINT "student_training_frequencies_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_exercises" ADD CONSTRAINT "training_exercises_workout_id_training_workouts_id_fkey" FOREIGN KEY ("workout_id") REFERENCES "training_workouts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_exercises" ADD CONSTRAINT "training_exercises_exercise_id_exercises_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "training_exercises" ADD CONSTRAINT "training_exercises_media_id_exercise_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "exercise_media"("id");--> statement-breakpoint
ALTER TABLE "training_plans" ADD CONSTRAINT "training_plans_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_plans" ADD CONSTRAINT "training_plans_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_workouts" ADD CONSTRAINT "training_workouts_plan_id_training_plans_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "training_plans"("id") ON DELETE CASCADE;