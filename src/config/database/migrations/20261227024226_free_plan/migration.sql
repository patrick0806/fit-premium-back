-- The free plan replaces the trial (decisions of 2026-12-26).
-- Both enums are rebuilt: a value added to an enum cannot be used in the same
-- transaction, and Postgres has no way to remove one.
-- The checks that compare a plan are rebuilt too: they keep the type they saw.
ALTER TABLE "plans" DROP CONSTRAINT "plans_catalog_only";--> statement-breakpoint
ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_business_limit";--> statement-breakpoint
ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_business_price";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "subscription_status";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "plan" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "plan" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "plans" ALTER COLUMN "code" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "subscription_plan";--> statement-breakpoint
-- A trial or an expired account goes to the free plan. A trial that already had
-- a plan given by the administrator keeps it. Nobody is suspended: an account
-- above the limit keeps its students and cannot add more.
UPDATE "subscriptions" SET "plan" = 'FREE', "status" = 'FREE', "custom_student_limit" = NULL, "custom_price_cents" = NULL, "updated_at" = now() WHERE "status" = 'EXPIRED' OR ("status" = 'TRIAL' AND "plan" = 'BASIC');--> statement-breakpoint
UPDATE "subscriptions" SET "status" = 'ACTIVE', "updated_at" = now() WHERE "status" = 'TRIAL';--> statement-breakpoint
INSERT INTO "plans" ("code", "student_limit", "price_cents") VALUES ('FREE', 1, 0);--> statement-breakpoint
UPDATE "plans" SET "price_cents" = 3990, "updated_at" = now() WHERE "code" = 'BASIC';--> statement-breakpoint
UPDATE "plans" SET "price_cents" = 7990, "updated_at" = now() WHERE "code" = 'STANDARD';--> statement-breakpoint
CREATE TYPE "subscription_plan" AS ENUM('FREE', 'BASIC', 'STANDARD', 'BUSINESS');--> statement-breakpoint
CREATE TYPE "subscription_status" AS ENUM('FREE', 'ACTIVE', 'PAYMENT_PENDING', 'SUSPENDED', 'CANCELED');--> statement-breakpoint
ALTER TABLE "plans" ALTER COLUMN "code" SET DATA TYPE "subscription_plan" USING "code"::"subscription_plan";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "plan" SET DATA TYPE "subscription_plan" USING "plan"::"subscription_plan";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "plan" SET DEFAULT 'FREE'::"subscription_plan";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DATA TYPE "subscription_status" USING "status"::"subscription_status";--> statement-breakpoint
ALTER TABLE "subscriptions" ALTER COLUMN "status" SET DEFAULT 'FREE'::"subscription_status";--> statement-breakpoint
ALTER TABLE "subscriptions" DROP COLUMN "trial_ends_at";--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_free_price" CHECK ("code"::text <> 'FREE' OR "price_cents" = 0);--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_catalog_only" CHECK ("code"::text <> 'BUSINESS');--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_business_limit" CHECK (("plan"::text = 'BUSINESS') = ("custom_student_limit" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_business_price" CHECK ("custom_price_cents" IS NULL OR "plan"::text = 'BUSINESS');
