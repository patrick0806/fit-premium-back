ALTER TABLE "organizations" ADD COLUMN "slug" varchar(50);--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "student_address_changed_at" timestamp with time zone;--> statement-breakpoint
-- Who already chose an address for the page keeps it.
UPDATE "organizations" o SET "slug" = p."slug" FROM "coach_pages" p
  WHERE p."organization_id" = o."id" AND p."slug" IS NOT NULL;--> statement-breakpoint
-- The others get one from the name, oldest first, by the rules of the sign-up.
DO $$
DECLARE
  org record;
  base text;
  extended text;
  candidate text;
  n integer;
  reserved text[] := ARRAY['premiumfit','premium-fit','premium','admin','administrador','suporte','support','ajuda','oficial','api','app','painel','login','entrar','cadastro','conta','seguranca','pagamento','termos','privacidade'];
BEGIN
  FOR org IN
    SELECT "id", "name" FROM "organizations" WHERE "slug" IS NULL ORDER BY "created_at", "id"
  LOOP
    base := lower(regexp_replace(normalize(org.name, NFD), '[\u0300-\u036f]', '', 'g'));
    base := trim(both '-' from regexp_replace(base, '[^a-z0-9]+', '-', 'g'));
    base := rtrim(left(base, 50), '-');
    IF length(base) < 3 OR base = ANY(reserved) THEN
      extended := ltrim(base || '-consultoria', '-');
      IF base <> '' AND length(extended) <= 50 THEN
        base := extended;
      ELSE
        base := 'personal';
      END IF;
    END IF;
    candidate := base;
    n := 2;
    WHILE EXISTS (SELECT 1 FROM "organizations" WHERE "slug" = candidate) LOOP
      candidate := rtrim(left(base, 49 - length(n::text)), '-') || '-' || n;
      n := n + 1;
    END LOOP;
    UPDATE "organizations" SET "slug" = candidate WHERE "id" = org.id;
  END LOOP;
END $$;--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_slug_key" UNIQUE("slug");--> statement-breakpoint
-- Every link already sent points at the old address.
UPDATE "student_links" SET "expires_at" = now() WHERE "expires_at" > now();--> statement-breakpoint
UPDATE "organizations" o SET "student_address_changed_at" = now()
  WHERE EXISTS (SELECT 1 FROM "students" s WHERE s."organization_id" = o."id");
