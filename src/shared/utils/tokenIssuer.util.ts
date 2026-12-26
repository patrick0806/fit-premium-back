/** Who signs the tokens of owners and students: the origin of the product. */
export const tokenIssuer = (appUrl: string): string => new URL(appUrl).origin;
