import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray, isNotNull, lt, notInArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  brandImages,
  brands,
  coachPages,
  organizations,
  type Brand,
  type BrandImage,
  type CoachPage,
} from '@config/database/schema';
import { DEFAULT_COLORS } from '@shared/brand/brandIdentity';

export type BrandValues = Pick<
  Brand,
  'name' | 'logoImageId' | 'primaryColor' | 'secondaryColor'
>;
export type PageValues = Partial<
  Pick<CoachPage, 'template' | 'content' | 'publishedAt'>
>;

/** What can be read and written while the brand of an organization is locked. */
export interface LockedBrand {
  organizationName: string;
  organizationSlug: string;
  brand: Brand;
  page: CoachPage;
  /** Which of the ids are images of this organization. */
  existingImages(ids: string[]): Promise<string[]>;
  saveBrand(values: BrandValues): Promise<Brand>;
  savePage(values: PageValues): Promise<CoachPage>;
  countImages(): Promise<number>;
  insertImage(
    image: Pick<BrandImage, 'id' | 'width' | 'height'>,
  ): Promise<void>;
  /** Removes the records created before `before` and not in `keep`. */
  deleteImages(keep: string[], before: Date): Promise<string[]>;
}

export interface BrandRecords {
  organizationName: string;
  organizationSlug: string;
  brand: Brand | null;
  page: CoachPage | null;
}

/** Every private query is restricted to the organization received. */
@Injectable()
export class BrandsRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  async findByOrganizationId(
    organizationId: string,
  ): Promise<BrandRecords | null> {
    const [row] = await this.db
      .select({
        organizationName: organizations.name,
        organizationSlug: organizations.slug,
        brand: brands,
        page: coachPages,
      })
      .from(organizations)
      .leftJoin(brands, eq(brands.organizationId, organizations.id))
      .leftJoin(coachPages, eq(coachPages.organizationId, organizations.id))
      .where(eq(organizations.id, organizationId));
    return row ?? null;
  }

  async findPublishedBySlug(slug: string) {
    const [row] = await this.db
      .select({ brand: brands, page: coachPages })
      .from(coachPages)
      .innerJoin(brands, eq(brands.organizationId, coachPages.organizationId))
      .innerJoin(organizations, eq(organizations.id, coachPages.organizationId))
      .where(
        and(eq(organizations.slug, slug), isNotNull(coachPages.publishedAt)),
      );
    return row ?? null;
  }

  /** Public reading of an image: the id is the only thing the caller has. */
  async findImage(imageId: string): Promise<BrandImage | null> {
    const [image] = await this.db
      .select()
      .from(brandImages)
      .where(eq(brandImages.id, imageId));
    return image ?? null;
  }

  /**
   * Serializes everything that writes the brand of one organization: saving,
   * publishing and adding images. Creates the rows on the first write.
   * `null` means the organization does not exist.
   */
  withBrandLock<T>(
    organizationId: string,
    work: (locked: LockedBrand | null) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const [organization] = await tx
        .select({ name: organizations.name, slug: organizations.slug })
        .from(organizations)
        .where(eq(organizations.id, organizationId));
      if (!organization) return work(null);

      await tx
        .insert(brands)
        .values({ organizationId, name: organization.name, ...DEFAULT_COLORS })
        .onConflictDoNothing();
      const [brand] = await tx
        .select()
        .from(brands)
        .where(eq(brands.organizationId, organizationId))
        .for('update');
      await tx
        .insert(coachPages)
        .values({ organizationId, content: {} })
        .onConflictDoNothing({ target: coachPages.organizationId });
      const [page] = await tx
        .select()
        .from(coachPages)
        .where(eq(coachPages.organizationId, organizationId));

      const ownImages = eq(brandImages.organizationId, organizationId);
      return work({
        organizationName: organization.name,
        organizationSlug: organization.slug,
        brand,
        page,
        existingImages: async (ids) => {
          if (!ids.length) return [];
          const rows = await tx
            .select({ id: brandImages.id })
            .from(brandImages)
            .where(and(ownImages, inArray(brandImages.id, ids)));
          return rows.map((row) => row.id);
        },
        saveBrand: async (values) => {
          const [saved] = await tx
            .update(brands)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(brands.organizationId, organizationId))
            .returning();
          return saved;
        },
        savePage: async (values) => {
          const [saved] = await tx
            .update(coachPages)
            .set({ ...values, updatedAt: new Date() })
            .where(eq(coachPages.organizationId, organizationId))
            .returning();
          return saved;
        },
        countImages: () => tx.$count(brandImages, ownImages),
        insertImage: async (image) => {
          await tx.insert(brandImages).values({ ...image, organizationId });
        },
        deleteImages: async (keep, before) => {
          const rows = await tx
            .delete(brandImages)
            .where(
              and(
                ownImages,
                lt(brandImages.createdAt, before),
                keep.length ? notInArray(brandImages.id, keep) : undefined,
              ),
            )
            .returning({ id: brandImages.id });
          return rows.map((row) => row.id);
        },
      });
    });
  }
}
