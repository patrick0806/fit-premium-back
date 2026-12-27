CREATE TABLE "access_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" inet NOT NULL,
	"source_port" integer,
	"account_type" varchar(8) NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "access_records_port" CHECK ("source_port" BETWEEN 1 AND 65535)
);
--> statement-breakpoint
CREATE INDEX "access_records_occurred_idx" ON "access_records" ("occurred_at");--> statement-breakpoint
CREATE INDEX "access_records_account_idx" ON "access_records" ("account_id","occurred_at");--> statement-breakpoint
CREATE INDEX "access_records_ip_idx" ON "access_records" ("ip","occurred_at");