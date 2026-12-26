ALTER TYPE "subscription_plan" ADD VALUE 'BUSINESS';--> statement-breakpoint
CREATE TABLE "plans" (
	"code" "subscription_plan" PRIMARY KEY,
	"student_limit" integer NOT NULL,
	"price_cents" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_catalog_only" CHECK ("code"::text <> 'BUSINESS'),
	CONSTRAINT "plans_student_limit_range" CHECK ("student_limit" BETWEEN 1 AND 10000),
	CONSTRAINT "plans_price_positive" CHECK ("price_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "custom_student_limit" integer;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "custom_price_cents" integer;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_business_limit" CHECK (("plan"::text = 'BUSINESS') = ("custom_student_limit" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_business_price" CHECK ("custom_price_cents" IS NULL OR "plan"::text = 'BUSINESS');--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_custom_range" CHECK (("custom_student_limit" IS NULL OR "custom_student_limit" BETWEEN 1 AND 10000) AND ("custom_price_cents" IS NULL OR "custom_price_cents" >= 0));--> statement-breakpoint
INSERT INTO "plans" ("code", "student_limit", "price_cents") VALUES ('BASIC', 10, 6000), ('STANDARD', 30, 10000);
