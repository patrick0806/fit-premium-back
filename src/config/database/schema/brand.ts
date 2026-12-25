import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { organizations } from './organization';

export enum PageTemplate {
  MODERN = 'MODERN',
  BOLD = 'BOLD',
  EDITORIAL = 'EDITORIAL',
}

export const pageTemplateEnum = pgEnum('page_template', [
  PageTemplate.MODERN,
  PageTemplate.BOLD,
  PageTemplate.EDITORIAL,
]);

const dates = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
};

const tenant = () =>
  uuid('organization_id').references(() => organizations.id, {
    onDelete: 'cascade',
  });

/** One per organization, created on the first write. Also used by the student area. */
export const brands = pgTable('brands', {
  organizationId: tenant().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  logoImageId: uuid('logo_image_id'),
  primaryColor: varchar('primary_color', { length: 7 }).notNull(),
  secondaryColor: varchar('secondary_color', { length: 7 }).notNull(),
  ...dates,
});

export const coachPages = pgTable('coach_pages', {
  organizationId: tenant().primaryKey(),
  /** Unique on the whole platform: `/p/<slug>` does not carry the organization. */
  slug: varchar('slug', { length: 50 }).unique(),
  template: pageTemplateEnum('template').notNull().default(PageTemplate.MODERN),
  /** Read and written whole; its shape is defined by `pageContentSchema`. */
  content: jsonb('content').notNull(),
  /** Set while the page is on the air. */
  publishedAt: timestamp('published_at', { withTimezone: true }),
  ...dates,
});

export const brandImages = pgTable(
  'brand_images',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    organizationId: tenant().notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('brand_images_organization_idx').on(t.organizationId)],
);

export type Brand = typeof brands.$inferSelect;
export type CoachPage = typeof coachPages.$inferSelect;
export type BrandImage = typeof brandImages.$inferSelect;
