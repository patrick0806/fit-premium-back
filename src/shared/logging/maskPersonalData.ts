/**
 * Last barrier before a log line is written. It recognizes credentials by the
 * name of the field and personal data by its shape; it cannot recognize a name
 * or a free note, which must still be left out by whoever logs.
 */
const REMOVED = '[removido]';
const OMITTED = '[omitido]';
const MAX_DEPTH = 8;

const CREDENTIAL =
  /pass(word|wd)|senha|token|secret|authorization|cookie|api[-_]?key/i;
const PHONE_FIELD = /phone|telefone|whatsapp|celular/i;
const DOCUMENT_FIELD = /cpf|cnpj|document/i;

const EMAIL =
  /([\p{L}\p{N}._%+-]+)(@|%40)([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,})/gu;
// Never inside an identifier: nothing alphanumeric or a hyphen may touch it.
const START = '(?<![\\w-])';
const END = '(?![\\w-])';
const bounded = (pattern: string) => new RegExp(START + pattern + END, 'g');
const DOCUMENTS = [
  bounded('[A-Z0-9]{2}\\.[A-Z0-9]{3}\\.[A-Z0-9]{3}/[A-Z0-9]{4}-\\d{2}'),
  bounded('\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}'),
  // CNPJ without punctuation, with letters or not.
  bounded('[A-Z0-9]{12}\\d{2}'),
];
const PHONES = [
  // With separators: (11) 98765-4321, +55 11 3456-7890.
  /(?<![\w-])(?:\+?55[\s-]?)?(?:\(\d{2}\)\s?|\d{2}[\s-])9?\d{4}[\s-]\d{4}(?![\w-])/g,
  // Digits only, with or without the country code; CPF has 11 as well.
  bounded('\\+?\\d{10,13}'),
];
const BEARER = /\bBearer\s+[\w.~+/-]+=*/gi;
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const QUERY_CREDENTIAL =
  /([?&](?:token|password|secret|signature|x-amz-[\w-]+)=)[^&\s"']+/gi;

/** Keeps only the last two digits, enough to tell two records apart. */
function digitsOnly(value: string) {
  const significant = value.replace(/[^A-Za-z0-9]/g, '');
  return (
    '*'.repeat(Math.max(significant.length - 2, 0)) + significant.slice(-2)
  );
}

export function maskText(text: string): string {
  let masked = text
    .replace(BEARER, `Bearer ${REMOVED}`)
    .replace(JWT, REMOVED)
    .replace(QUERY_CREDENTIAL, `$1${REMOVED}`)
    .replace(
      EMAIL,
      (_, local: string, at: string, domain: string) =>
        `${local[0]}***${at}${domain}`,
    );
  for (const pattern of [...DOCUMENTS, ...PHONES]) {
    masked = masked.replace(pattern, digitsOnly);
  }
  return masked;
}

/** A masked copy; what was given is never changed. */
export function maskPersonalData(value: unknown): unknown {
  try {
    return walk(value, '', new Set(), 0);
  } catch {
    return OMITTED;
  }
}

function walk(
  value: unknown,
  key: string,
  open: Set<object>,
  depth: number,
): unknown {
  if (value === null || value === undefined) return value;
  if (CREDENTIAL.test(key) && typeof value !== 'boolean') return REMOVED;
  if (typeof value === 'string' || typeof value === 'number') {
    if (PHONE_FIELD.test(key) || DOCUMENT_FIELD.test(key)) {
      return digitsOnly(String(value));
    }
    return typeof value === 'string' ? maskText(value) : value;
  }
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (open.has(value) || depth >= MAX_DEPTH) return OMITTED;

  open.add(value);
  const next = (item: unknown, name: string) =>
    walk(item, name, open, depth + 1);
  let copy: unknown;
  if (Array.isArray(value)) {
    copy = value.map((item) => next(item, key));
  } else if (value instanceof Error) {
    copy = {
      name: value.name,
      message: next(value.message, ''),
      stack: next(value.stack, ''),
    };
  } else if (ArrayBuffer.isView(value)) {
    copy = OMITTED;
  } else {
    copy = Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, next(item, name)]),
    );
  }
  open.delete(value);
  return copy;
}
