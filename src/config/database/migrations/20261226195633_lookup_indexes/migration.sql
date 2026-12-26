DROP INDEX "email_idx";--> statement-breakpoint
CREATE INDEX "student_suspensions_organization_idx" ON "student_suspensions" ("organization_id");--> statement-breakpoint
CREATE INDEX "auth_refresh_token_families_expires_idx" ON "auth_refresh_token_families" ("family_expires_at");--> statement-breakpoint
CREATE INDEX "auth_refresh_tokens_family_idx" ON "auth_refresh_tokens" ("family_id");--> statement-breakpoint
CREATE INDEX "student_training_frequencies_organization_idx" ON "student_training_frequencies" ("organization_id");