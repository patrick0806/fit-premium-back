ALTER TABLE "training_sessions" ADD COLUMN "effort" integer;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD COLUMN "feedback" varchar(500);--> statement-breakpoint
ALTER TABLE "training_sessions" ADD COLUMN "feedback_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_effort" CHECK ("effort" BETWEEN 1 AND 5);