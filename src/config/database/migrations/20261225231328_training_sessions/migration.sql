CREATE TYPE "training_session_status" AS ENUM('IN_PROGRESS', 'COMPLETED', 'INCOMPLETE');--> statement-breakpoint
CREATE TABLE "training_session_exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"session_id" uuid NOT NULL,
	"position" integer NOT NULL,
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
	"notes" varchar(500)
);
--> statement-breakpoint
CREATE TABLE "training_session_sets" (
	"session_exercise_id" uuid,
	"set_number" integer,
	"load_kg" numeric(5,2),
	"reps" integer,
	"done_at" timestamp with time zone NOT NULL,
	CONSTRAINT "training_session_sets_pkey" PRIMARY KEY("session_exercise_id","set_number"),
	CONSTRAINT "training_session_sets_values" CHECK ("set_number" BETWEEN 1 AND 20
        AND ("load_kg" IS NULL OR "load_kg" BETWEEN 0 AND 999.99)
        AND ("reps" IS NULL OR "reps" BETWEEN 0 AND 999))
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"organization_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" "training_session_status" DEFAULT 'IN_PROGRESS'::"training_session_status" NOT NULL,
	"day" date NOT NULL,
	"plan_id" uuid NOT NULL,
	"workout_id" uuid NOT NULL,
	"workout_position" integer NOT NULL,
	"plan_name" varchar(80) NOT NULL,
	"workout_name" varchar(80),
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "training_sessions_completed" CHECK (("status" = 'COMPLETED') = ("completed_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX "training_session_exercises_session_idx" ON "training_session_exercises" ("session_id");--> statement-breakpoint
CREATE INDEX "training_session_exercises_media_idx" ON "training_session_exercises" ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "training_sessions_open_idx" ON "training_sessions" ("student_id") WHERE "status" = 'IN_PROGRESS';--> statement-breakpoint
CREATE INDEX "training_sessions_student_idx" ON "training_sessions" ("student_id","started_at");--> statement-breakpoint
CREATE INDEX "training_sessions_organization_idx" ON "training_sessions" ("organization_id");--> statement-breakpoint
ALTER TABLE "training_session_exercises" ADD CONSTRAINT "training_session_exercises_session_id_training_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "training_sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_session_exercises" ADD CONSTRAINT "training_session_exercises_media_id_exercise_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "exercise_media"("id");--> statement-breakpoint
ALTER TABLE "training_session_sets" ADD CONSTRAINT "training_session_sets_P2JzuIwtnxPz_fkey" FOREIGN KEY ("session_exercise_id") REFERENCES "training_session_exercises"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;