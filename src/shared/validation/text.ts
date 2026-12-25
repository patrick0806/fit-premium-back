/** PostgreSQL text cannot hold NUL: without this check the insert answers 500. */
export const hasNoNul = (value: string) => !value.includes('\0');

/** No line breaks, controls or direction overrides, which disguise what is read. */
export const isPlainLine = (value: string) => !/[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]/u.test(value);

/** At least one character that shows on screen: not only spaces or zero-width ones. */
export const isVisible = (value: string) =>
  /[^\p{Default_Ignorable_Code_Point}\p{C}\p{Z}]/u.test(value);
