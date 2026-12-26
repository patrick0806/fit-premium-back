CREATE TABLE "catalog_removed_keys" (
	"key" varchar(80) PRIMARY KEY,
	"removed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "curated_at" timestamp with time zone;