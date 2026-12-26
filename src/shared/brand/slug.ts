import { z } from 'zod';
import { slugfy } from '@shared/utils/slugfy.util';

/** Names that would pass for the platform itself. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'premiumfit',
  'premium-fit',
  'premium',
  'admin',
  'administrador',
  'suporte',
  'support',
  'ajuda',
  'oficial',
  'api',
  'app',
  'painel',
  'login',
  'entrar',
  'cadastro',
  'conta',
  'seguranca',
  'pagamento',
  'termos',
  'privacidade',
]);

const FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const slugSchema = z
  .string()
  .min(3)
  .max(50)
  .regex(FORMAT, 'Only lower case letters, numbers and single hyphens')
  .refine((slug) => !RESERVED_SLUGS.has(slug), 'Reserved address');

export const isValidSlug = (value: string) =>
  slugSchema.safeParse(value).success;

/** From the brand name. Empty when nothing usable comes out of it. */
export function suggestSlug(name: string): string {
  const base = slugfy(name).slice(0, 50).replace(/-+$/, '');
  if (isValidSlug(base)) return base;
  const extended = `${base}-consultoria`.replace(/^-/, '');
  return base && isValidSlug(extended) ? extended : '';
}

export const SLUG_MAX_LENGTH = 50;

/** Where the address of a new organization starts from. Always valid. */
export const slugBase = (organizationName: string) =>
  suggestSlug(organizationName) || 'personal';

/** Cuts the base so the suffix fits. */
export function withSlugSuffix(base: string, suffix: string): string {
  const head = base
    .slice(0, SLUG_MAX_LENGTH - suffix.length - 1)
    .replace(/-+$/, '');
  return `${head}-${suffix}`;
}

/** The base itself, or the lowest of `-2`, `-3`… that is not taken. */
export function firstFreeSlug(base: string, taken: ReadonlySet<string>) {
  let candidate = base;
  for (let n = 2; taken.has(candidate); n++) {
    candidate = withSlugSuffix(base, String(n));
  }
  return candidate;
}
