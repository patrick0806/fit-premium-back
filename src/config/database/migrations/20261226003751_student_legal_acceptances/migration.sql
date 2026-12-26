DROP INDEX "legal_acceptances_user_idx";--> statement-breakpoint
ALTER TABLE "legal_acceptances" ADD COLUMN "student_id" uuid;--> statement-breakpoint
ALTER TABLE "legal_acceptances" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "legal_acceptances_user_version_idx" ON "legal_acceptances" ("user_id","document","version") WHERE "user_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "legal_acceptances_student_version_idx" ON "legal_acceptances" ("student_id","document","version") WHERE "student_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "legal_acceptances" ADD CONSTRAINT "legal_acceptances_student_id_students_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "legal_acceptances" ADD CONSTRAINT "legal_acceptances_one_person" CHECK (num_nonnulls("user_id", "student_id") = 1);