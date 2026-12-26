CREATE TABLE "auth_mfa_failures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" text NOT NULL,
	"at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_mfa_recovery_codes" (
	"user_id" text,
	"hash" text,
	CONSTRAINT "auth_mfa_recovery_codes_pkey" PRIMARY KEY("user_id","hash")
);
--> statement-breakpoint
CREATE TABLE "auth_mfa_totp" (
	"user_id" text PRIMARY KEY,
	"secret" text NOT NULL,
	"confirmed" boolean NOT NULL,
	"pending_secret" text,
	"last_used_step" bigint
);
--> statement-breakpoint
CREATE TABLE "platform_audit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"actor_user_id" uuid,
	"actor_origin" varchar(8) NOT NULL,
	"action" varchar(40) NOT NULL,
	"organization_id" uuid,
	"target_user_id" uuid,
	"before" jsonb,
	"after" jsonb,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mfa_enrollment_expires_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "auth_mfa_failures_user_idx" ON "auth_mfa_failures" ("user_id","at");--> statement-breakpoint
CREATE INDEX "platform_audit_organization_idx" ON "platform_audit_events" ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "platform_audit_action_idx" ON "platform_audit_events" ("action","created_at");