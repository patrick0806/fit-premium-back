import { sql, type AnyColumn } from 'drizzle-orm';
import { toSearchName } from '@shared/utils/searchName';

const ACCENTED = 'áàâãäéèêëíìîïóòôõöúùûüçñ';
const PLAIN = 'aaaaaeeeeiiiiooooouuuucn';

/** Lower case and without the accents of Portuguese, on both sides. */
export const foldedColumn = (column: AnyColumn) =>
  sql`translate(lower(${column}), ${ACCENTED}, ${PLAIN})`;

/** Matches part of the text. `%` and `_` typed by the person are read as themselves. */
export const containsText = (column: AnyColumn, search: string) => {
  const pattern = `%${toSearchName(search).replace(/[\\%_]/g, '\\$&')}%`;
  return sql`${foldedColumn(column)} LIKE ${pattern}`;
};
