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
