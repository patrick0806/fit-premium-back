/**
 * How a customer name is compared: no accents, lower case. Recomposed and cut to
 * the column size, because decomposing makes some scripts longer than the name.
 */
export const toSearchName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .normalize('NFC')
    .slice(0, 240);
