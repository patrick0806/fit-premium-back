-- CREF is stored without mask: `094821-G/SP` becomes `094821GSP`.
UPDATE "users" SET "cref" = regexp_replace(upper("cref"), '[^A-Z0-9]', '', 'g') WHERE "cref" IS NOT NULL;--> statement-breakpoint
-- Refuse to shorten the column over a value that is not a CREF.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "users" WHERE "cref" !~ '^[0-9]{6}[GP][A-Z]{2}$') THEN
    RAISE EXCEPTION 'users.cref has values outside the 000000GUF format';
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "cref" SET DATA TYPE varchar(9);--> statement-breakpoint
DROP INDEX "users_organization_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "users_organization_idx" ON "users" ("organization_id");
