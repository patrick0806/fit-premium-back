import type { PageContent } from './pageContent.schema';

export type Requirement = 'slug' | 'name' | 'logo' | 'whatsapp' | 'description';

/** What a page needs to be on the air. */
export function missingRequirements(page: {
  slug?: string | null;
  name: string;
  logoImageId?: string | null;
  content: PageContent;
}): Requirement[] {
  const required: [Requirement, unknown][] = [
    ['slug', page.slug],
    ['name', page.name],
    ['logo', page.logoImageId],
    ['whatsapp', page.content.contact.whatsapp],
    ['description', page.content.presentation.description],
  ];
  return required.filter(([, value]) => !value).map(([name]) => name);
}

/** Every image the brand and the content point at, without repetition. */
export function referencedImageIds(
  logoImageId: string | null,
  content: PageContent,
): string[] {
  const ids = [
    logoImageId,
    content.presentation.profileImageId,
    content.presentation.coverImageId,
    ...content.testimonials.map((testimonial) => testimonial.photoImageId),
  ];
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}
